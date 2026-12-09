import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";
import PocketBase from "pocketbase";

// Deleting an account removes everything the user owns (cascades on the
// per-user `user` relations, plus a hook for `jobs`, whose `user` is plain
// text) and nothing anyone else owns — shared `content` included.

const PASSWORD = "password12345";
const PER_USER = [
  "articles",
  "tags",
  "highlights",
  "collections",
  "source_favorites",
] as const;

let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

let seq = 0;
function unique(tag: string): string {
  return `${tag}-${Date.now()}-${seq++}`;
}

async function makeUser(): Promise<{ id: string; client: PocketBase }> {
  const email = `${unique("del")}@test.local`;
  const u = await h.pb.collection("users").create({
    email,
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    tier: "standard",
    monthly_quota_used: 0,
  });
  const client = new PocketBase(h.url);
  await client.collection("users").authWithPassword(email, PASSWORD);
  return { id: u.id, client };
}

interface Owned {
  article: string;
  articleTag: string;
  collectionItem: string;
}

/** Give `uid` one row in every per-user collection, all via the superuser. */
async function seed(
  uid: string,
  contentId: string,
  sourceId: string,
): Promise<Owned> {
  const article = await h.pb.collection("articles").create({
    user: uid,
    content: contentId,
    url: "https://example.com/shared",
    status: "unread",
    progress: 0,
    is_private: false,
  });
  const tag = await h.pb
    .collection("tags")
    .create({ user: uid, name: "ai", slug: "ai" });
  const articleTag = await h.pb.collection("article_tags").create({
    article: article.id,
    tag: tag.id,
    source: "ai",
    confidence: 0.9,
  });
  await h.pb.collection("highlights").create({
    user: uid,
    article: article.id,
    text: "hi",
    color: "yellow",
  });
  const col = await h.pb
    .collection("collections")
    .create({ user: uid, name: "Reading", slug: "reading" });
  const collectionItem = await h.pb
    .collection("collection_items")
    .create({ collection: col.id, article: article.id, order: 0 });
  await h.pb
    .collection("source_favorites")
    .create({ user: uid, source: sourceId });
  // jobs.canonical_url is unique, so each job needs its own URL. Two jobs, one
  // finished and one queued with nobody else waiting: both belong to the user
  // alone and must go with them.
  for (const status of ["done", "queued"]) {
    await h.pb.collection("jobs").create({
      user: uid,
      canonical_url: `https://example.com/${unique("job")}`,
      type: "extract",
      status,
      attempts: 0,
    });
  }
  return {
    article: article.id,
    articleTag: articleTag.id,
    collectionItem: collectionItem.id,
  };
}

async function countFor(collection: string, uid: string): Promise<number> {
  const res = await h.pb
    .collection(collection)
    .getList(1, 1, { filter: h.pb.filter("user = {:uid}", { uid }) });
  return res.totalItems;
}

async function exists(collection: string, id: string): Promise<boolean> {
  try {
    await h.pb.collection(collection).getOne(id);
    return true;
  } catch {
    return false;
  }
}

describe("deleting an account", () => {
  it("removes the user's data and leaves other users and shared content", async () => {
    const content = await h.pb.collection("content").create({
      canonical_url: `https://example.com/${unique("content")}`,
      content_hash: unique("hash"),
      source_type: "article",
      extract_status: "ok",
    });
    const source = await h.pb.collection("sources").create({
      host: `${unique("host")}.com`,
      name: "Shared",
      favicon_status: "none",
    });

    const a = await makeUser();
    const b = await makeUser();
    const aRows = await seed(a.id, content.id, source.id);
    const bRows = await seed(b.id, content.id, source.id);

    await a.client.collection("users").delete(a.id);

    expect(await exists("users", a.id)).toBe(false);
    for (const name of [...PER_USER, "jobs"]) {
      expect(await countFor(name, a.id), name).toBe(0);
    }
    expect(await exists("article_tags", aRows.articleTag)).toBe(false);
    expect(await exists("collection_items", aRows.collectionItem)).toBe(false);

    expect(await exists("users", b.id)).toBe(true);
    for (const name of PER_USER) {
      expect(await countFor(name, b.id), name).toBe(1);
    }
    expect(await countFor("jobs", b.id)).toBe(2);
    expect(await exists("article_tags", bRows.articleTag)).toBe(true);
    expect(await exists("collection_items", bRows.collectionItem)).toBe(true);

    // Shared, not per-user: survives.
    expect(await exists("content", content.id)).toBe(true);
    expect(await exists("sources", source.id)).toBe(true);
  });

  for (const status of ["queued", "running"]) {
    it(`hands a ${status} job another user is waiting on to that user`, async () => {
      const url = `https://example.com/${unique("shared-job")}`;
      const a = await makeUser();
      const b = await makeUser();
      await h.pb.collection("articles").create({
        user: a.id,
        url,
        canonical_url: url,
        status: "unread",
        progress: 0,
        is_private: false,
      });
      const job = await h.pb.collection("jobs").create({
        user: a.id,
        canonical_url: url,
        type: "extract",
        status,
        attempts: 0,
      });
      // B captured the same URL: their job insert hit the unique index, so
      // their article waits on A's job.
      const bArticle = await h.pb.collection("articles").create({
        user: b.id,
        url,
        canonical_url: url,
        status: "unread",
        progress: 0,
        is_private: false,
      });

      await a.client.collection("users").delete(a.id);

      const kept = await h.pb.collection("jobs").getOne(job.id);
      expect(kept.user).toBe(b.id);
      expect(kept.status).toBe(status);
      const waiting = await h.pb.collection("articles").getOne(bArticle.id);
      expect(waiting.content).toBe("");
    });
  }

  for (const status of ["failed", "done"]) {
    it(`hands a ${status} job to another user who saved the same URL`, async () => {
      // /api/retry resets the existing job for a URL and does nothing when
      // there is none, so B's Retry needs this job to survive A.
      const url = `https://example.com/${unique("finished-job")}`;
      const a = await makeUser();
      const b = await makeUser();
      const content = await h.pb.collection("content").create({
        canonical_url: url,
        content_hash: unique("hash"),
        source_type: "article",
        extract_status: status === "failed" ? "failed" : "ok",
      });
      const job = await h.pb.collection("jobs").create({
        user: a.id,
        canonical_url: url,
        type: "extract",
        status,
        attempts: 1,
        content: content.id,
      });
      // B's article was linked to the job's content when it finished.
      await h.pb.collection("articles").create({
        user: b.id,
        url,
        canonical_url: url,
        content: content.id,
        status: "unread",
        progress: 0,
        is_private: false,
      });

      await a.client.collection("users").delete(a.id);

      const kept = await h.pb.collection("jobs").getOne(job.id);
      expect(kept.user).toBe(b.id);
      expect(kept.status).toBe(status);
    });
  }

  it("deletes a job whose URL nobody else saved", async () => {
    const url = `https://example.com/${unique("lonely-job")}`;
    const a = await makeUser();
    await h.pb.collection("articles").create({
      user: a.id,
      url,
      canonical_url: url,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const job = await h.pb.collection("jobs").create({
      user: a.id,
      canonical_url: url,
      type: "extract",
      status: "failed",
      attempts: 1,
    });

    await a.client.collection("users").delete(a.id);

    expect(await exists("jobs", job.id)).toBe(false);
  });

  it("a user can delete their account when one tag labels several articles", async () => {
    const a = await makeUser();
    const tag = await a.client
      .collection("tags")
      .create({ user: a.id, name: "ai", slug: "ai" });
    for (let i = 0; i < 3; i++) {
      const article = await a.client.collection("articles").create({
        user: a.id,
        url: `https://example.com/${unique("tagged")}`,
        status: "unread",
        progress: 0,
        is_private: false,
      });
      await a.client
        .collection("article_tags")
        .create({ article: article.id, tag: tag.id, source: "user" });
    }

    await a.client.collection("users").delete(a.id);

    expect(await exists("users", a.id)).toBe(false);
    expect(await exists("tags", tag.id)).toBe(false);
  });

  it("deleting a tag removes its article links", async () => {
    const a = await makeUser();
    const tag = await a.client
      .collection("tags")
      .create({ user: a.id, name: "ai", slug: "ai" });
    const article = await a.client.collection("articles").create({
      user: a.id,
      url: `https://example.com/${unique("untag")}`,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    const link = await a.client
      .collection("article_tags")
      .create({ article: article.id, tag: tag.id, source: "user" });

    await a.client.collection("tags").delete(tag.id);

    expect(await exists("article_tags", link.id)).toBe(false);
    expect(await exists("articles", article.id)).toBe(true);
  });

  it("a user cannot link their article to another user's tag", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const aTag = await a.client
      .collection("tags")
      .create({ user: a.id, name: "ai", slug: "ai" });
    const bTag = await b.client
      .collection("tags")
      .create({ user: b.id, name: "ai", slug: "ai" });
    const bArticle = await b.client.collection("articles").create({
      user: b.id,
      url: `https://example.com/${unique("intruder")}`,
      status: "unread",
      progress: 0,
      is_private: false,
    });

    await expect(
      b.client
        .collection("article_tags")
        .create({ article: bArticle.id, tag: aTag.id, source: "user" }),
    ).rejects.toThrow();

    // Nor by repointing an existing link of their own.
    const own = await b.client
      .collection("article_tags")
      .create({ article: bArticle.id, tag: bTag.id, source: "user" });
    await expect(
      b.client.collection("article_tags").update(own.id, { tag: aTag.id }),
    ).rejects.toThrow();
    expect((await h.pb.collection("article_tags").getOne(own.id)).tag).toBe(
      bTag.id,
    );

    // Repointing to another of their own tags, or editing other fields, works.
    const bTag2 = await b.client
      .collection("tags")
      .create({ user: b.id, name: "ml", slug: "ml" });
    await b.client.collection("article_tags").update(own.id, { tag: bTag2.id });
    await b.client
      .collection("article_tags")
      .update(own.id, { confidence: 0.5 });
    const reread = await h.pb.collection("article_tags").getOne(own.id);
    expect(reread.tag).toBe(bTag2.id);
    expect(reread.confidence).toBe(0.5);

    // So A's account delete is never blocked by B's links.
    await a.client.collection("users").delete(a.id);
    expect(await exists("users", a.id)).toBe(false);
  });

  it("a user cannot repoint their link onto another user's article", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const article = (c: PocketBase, uid: string) =>
      c.collection("articles").create({
        user: uid,
        url: `https://example.com/${unique("repoint")}`,
        status: "unread",
        progress: 0,
        is_private: false,
      });
    const aArticle = await article(a.client, a.id);
    const bArticle = await article(b.client, b.id);
    const bTag = await b.client
      .collection("tags")
      .create({ user: b.id, name: "ai", slug: "ai" });
    const own = await b.client
      .collection("article_tags")
      .create({ article: bArticle.id, tag: bTag.id, source: "user" });

    await expect(
      b.client
        .collection("article_tags")
        .update(own.id, { article: aArticle.id }),
    ).rejects.toThrow();
    expect((await h.pb.collection("article_tags").getOne(own.id)).article).toBe(
      bArticle.id,
    );

    // Repointing to another of their own articles works.
    const bArticle2 = await article(b.client, b.id);
    await b.client
      .collection("article_tags")
      .update(own.id, { article: bArticle2.id });
    expect((await h.pb.collection("article_tags").getOne(own.id)).article).toBe(
      bArticle2.id,
    );
  });

  it("a user cannot delete another user", async () => {
    const owner = await makeUser();
    const intruder = await makeUser();
    await expect(
      intruder.client.collection("users").delete(owner.id),
    ).rejects.toThrow();
    expect(await exists("users", owner.id)).toBe(true);
  });
});

describe("user cascade migration", () => {
  const PB_BIN = process.env.PB_BIN ?? "pocketbase/pocketbase";
  const MIGRATIONS_SRC = "pocketbase/pb_migrations";
  const CASCADE_FILE = "1720600000_user_cascade.js";
  const PREVIOUS_LINK_RULE = "article.user = @request.auth.id";
  const OWN_LINK_RULE =
    "article.user = @request.auth.id && tag.user = @request.auth.id";
  const OWN_LINK_UPDATE_RULE =
    `(${OWN_LINK_RULE}) && ` +
    "(@request.body.tag:isset = false || @request.body.tag.user = @request.auth.id) && " +
    "(@request.body.article:isset = false || @request.body.article.user = @request.auth.id)";

  interface RelationField {
    name: string;
    cascadeDelete?: boolean;
  }

  async function cascadeFlags(pb: PocketBase): Promise<boolean[]> {
    const flags: boolean[] = [];
    for (const name of PER_USER) {
      const col = await pb.collections.getOne(name);
      // SDK 0.21 types predate `fields`, so describe the bit we read.
      const fields = (col as unknown as { fields: RelationField[] }).fields;
      const field = fields.find((f) => f.name === "user");
      flags.push(Boolean(field?.cascadeDelete));
    }
    return flags;
  }

  async function articleTags(pb: PocketBase): Promise<{
    tagCascade: boolean;
    createRule: string | null | undefined;
    updateRule: string | null | undefined;
  }> {
    const col = await pb.collections.getOne("article_tags");
    const fields = (col as unknown as { fields: RelationField[] }).fields;
    return {
      tagCascade: Boolean(fields.find((f) => f.name === "tag")?.cascadeDelete),
      createRule: col.createRule,
      updateRule: col.updateRule,
    };
  }

  it("cascades every per-user relation and lets users delete only themselves", async () => {
    expect(await cascadeFlags(h.pb)).toEqual(PER_USER.map(() => true));
    const users = await h.pb.collections.getOne("users");
    expect(users.deleteRule).toBe("id = @request.auth.id");
  });

  it("cascades article_tags from their tag and scopes links to own tags", async () => {
    expect(await articleTags(h.pb)).toEqual({
      tagCascade: true,
      createRule: OWN_LINK_RULE,
      updateRule: OWN_LINK_UPDATE_RULE,
    });
  });

  it("down turns the cascades back off and restores the delete rule", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-cascade-migrations-"));
    // `down 1` reverts the newest migration, so stop at the cascade.
    for (const f of readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js") && f <= CASCADE_FILE)
      .sort()) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-cascade-data-"));
    const h1 = await startEphemeralPb({ dir: dataDir, migrationsDir });
    // Guard: the cascade is applied, so the revert below undoes it.
    expect(await cascadeFlags(h1.pb)).toEqual(PER_USER.map(() => true));
    expect((await articleTags(h1.pb)).tagCascade).toBe(true);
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
      migrationsDir: mkdtempSync(join(tmpdir(), "pb-cascade-empty-")),
    });
    expect(await cascadeFlags(h2.pb)).toEqual(PER_USER.map(() => false));
    expect(await articleTags(h2.pb)).toEqual({
      tagCascade: false,
      createRule: PREVIOUS_LINK_RULE,
      updateRule: PREVIOUS_LINK_RULE,
    });
    const users = await h2.pb.collections.getOne("users");
    expect(users.deleteRule).toBe("id = @request.auth.id");
    await h2.stop();
  }, 30000);
});
