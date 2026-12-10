import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";
import PocketBase from "pocketbase";

// A share is a public card for one article. The API rules decide who can see
// or change it: only the owner reads, toggles or deletes it, and only the
// service client (superuser, which skips rules) creates one.

const PASSWORD = "password12345";
let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

let seq = 0;
async function makeUser(): Promise<{ id: string; client: PocketBase }> {
  const email = `share-${Date.now()}-${seq++}@test.local`;
  const u = await h.pb.collection("users").create({
    email,
    password: PASSWORD,
    passwordConfirm: PASSWORD,
  });
  const client = new PocketBase(h.url);
  await client.collection("users").authWithPassword(email, PASSWORD);
  return { id: u.id, client };
}

async function makeArticle(userId: string): Promise<string> {
  const url = `https://example.com/share-${Date.now()}-${seq++}`;
  const a = await h.pb.collection("articles").create({
    user: userId,
    url,
    canonical_url: url,
    status: "unread",
    progress: 0,
    is_private: false,
  });
  return a.id;
}

async function makeShare(userId: string, articleId: string) {
  return h.pb.collection("shares").create({
    token: `tok-${Date.now()}-${seq++}`,
    user: userId,
    article: articleId,
    include_highlights: true,
    include_notes: true,
  });
}

async function setup() {
  const a = await makeUser();
  const b = await makeUser();
  const articleId = await makeArticle(a.id);
  const share = await makeShare(a.id, articleId);
  return { a, b, articleId, share };
}

describe("shares rules", () => {
  it("a signed-in user cannot create a share", async () => {
    const a = await makeUser();
    const articleId = await makeArticle(a.id);
    const before = (await h.pb.collection("shares").getFullList()).length;
    const err = await a.client
      .collection("shares")
      .create({ token: `mine-${Date.now()}`, user: a.id, article: articleId })
      .then(
        () => null,
        (e: { status: number }) => e,
      );
    expect([400, 403]).toContain(err?.status);
    expect((await h.pb.collection("shares").getFullList()).length).toBe(before);
  });

  it("the owner can view and toggle their share", async () => {
    const { a, share } = await setup();
    const seen = await a.client.collection("shares").getOne(share.id);
    expect(seen.id).toBe(share.id);
    const updated = await a.client
      .collection("shares")
      .update(share.id, { include_notes: false });
    expect(updated.include_notes).toBe(false);
  });

  it("the owner cannot change token, user or article", async () => {
    const { a, b, share } = await setup();
    const otherArticle = await makeArticle(a.id);
    for (const body of [
      { token: "hijacked" },
      { user: b.id },
      { article: otherArticle },
    ]) {
      await expect(
        a.client.collection("shares").update(share.id, body),
      ).rejects.toThrow();
    }
    const reread = await h.pb.collection("shares").getOne(share.id);
    expect(reread.token).toBe(share.token);
    expect(reread.user).toBe(share.user);
    expect(reread.article).toBe(share.article);
  });

  it("another user cannot see, change or delete it", async () => {
    const { b, share } = await setup();
    const col = b.client.collection("shares");
    await expect(col.getOne(share.id)).rejects.toMatchObject({ status: 404 });
    expect((await col.getList(1, 50)).totalItems).toBe(0);
    await expect(
      col.update(share.id, { include_notes: false }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(col.delete(share.id)).rejects.toMatchObject({ status: 404 });
    const reread = await h.pb.collection("shares").getOne(share.id);
    expect(reread.include_notes).toBe(true);
  });

  it("the owner can delete their share", async () => {
    const { a, share } = await setup();
    await a.client.collection("shares").delete(share.id);
    await expect(h.pb.collection("shares").getOne(share.id)).rejects.toThrow();
  });

  it("anonymous requests see nothing", async () => {
    const { share } = await setup();
    const anon = new PocketBase(h.url);
    expect((await anon.collection("shares").getList(1, 50)).totalItems).toBe(0);
    await expect(
      anon.collection("shares").getOne(share.id),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("one share per article", async () => {
    const { a, articleId } = await setup();
    await expect(makeShare(a.id, articleId)).rejects.toThrow();
  });

  it("token is unique", async () => {
    const { a, share } = await setup();
    const other = await makeArticle(a.id);
    await expect(
      h.pb.collection("shares").create({
        token: share.token,
        user: a.id,
        article: other,
      }),
    ).rejects.toThrow();
  });

  it("deleting the article removes the share", async () => {
    const { articleId, share } = await setup();
    await h.pb.collection("articles").delete(articleId);
    await expect(h.pb.collection("shares").getOne(share.id)).rejects.toThrow();
  });

  it("deleting the user removes the share", async () => {
    const { a, share } = await setup();
    await h.pb.collection("users").delete(a.id);
    await expect(h.pb.collection("shares").getOne(share.id)).rejects.toThrow();
  });
});

describe("shares migration", () => {
  const PB_BIN = process.env.PB_BIN ?? "pocketbase/pocketbase";
  const MIGRATIONS_SRC = "pocketbase/pb_migrations";
  const FILE = "1720900000_shares.js";

  it("down removes the collection", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-shares-migrations-"));
    // `down 1` reverts the newest migration, so stop at this one.
    for (const f of readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js") && f <= FILE)
      .sort()) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-shares-data-"));
    const names = async (pb: PbHandle["pb"]) =>
      (await pb.collections.getFullList()).map((c: { name: string }) => c.name);
    const h1 = await startEphemeralPb({ dir: dataDir, migrationsDir });
    expect(await names(h1.pb)).toContain("shares");
    await h1.stop();
    execFileSync(
      PB_BIN,
      [
        "migrate",
        "down",
        "1",
        `--dir=${dataDir}`,
        `--migrationsDir=${migrationsDir}`,
      ],
      { input: "y\n" },
    ); // answers the revert confirmation prompt
    const h2 = await startEphemeralPb({
      dir: dataDir,
      migrationsDir: mkdtempSync(join(tmpdir(), "pb-shares-empty-")),
    });
    expect(await names(h2.pb)).not.toContain("shares");
    await h2.stop();
  }, 30000);
});
