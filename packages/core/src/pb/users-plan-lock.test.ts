import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";
import PocketBase from "pocketbase";

// Plan fields (tier, usage counter, period, stored key) are server-owned:
// only the service client (superuser) may write them, on create or update.

const PASSWORD = "password12345";
let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

let seq = 0;
function email(tag: string): string {
  return `${tag}-${Date.now()}-${seq++}@test.local`;
}

async function makeUser(): Promise<{ id: string; client: PocketBase }> {
  const address = email("lock");
  const u = await h.pb.collection("users").create({
    email: address,
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    tier: "standard",
    monthly_quota_used: 3,
    quota_period: "2026-12",
  });
  const client = new PocketBase(h.url);
  await client.collection("users").authWithPassword(address, PASSWORD);
  return { id: u.id, client };
}

describe("users plan-field lock", () => {
  it("a user cannot change their own tier", async () => {
    const a = await makeUser();
    await expect(
      a.client.collection("users").update(a.id, { tier: "pro" }),
    ).rejects.toThrow();
    const reread = await h.pb.collection("users").getOne(a.id);
    expect(reread.tier).toBe("standard");
  });

  it("a user cannot change their own usage counter or period", async () => {
    const a = await makeUser();
    await expect(
      a.client.collection("users").update(a.id, { monthly_quota_used: 0 }),
    ).rejects.toThrow();
    await expect(
      a.client.collection("users").update(a.id, { quota_period: "2020-01" }),
    ).rejects.toThrow();
    const reread = await h.pb.collection("users").getOne(a.id);
    expect(reread.monthly_quota_used).toBe(3);
    expect(reread.quota_period).toBe("2026-12");
  });

  it("a user cannot set ai_key_enc", async () => {
    const a = await makeUser();
    await expect(
      a.client.collection("users").update(a.id, { ai_key_enc: "x" }),
    ).rejects.toThrow();
    const reread = await h.pb.collection("users").getOne(a.id);
    expect(reread.ai_key_enc).toBe("");
  });

  // PocketBase accepts `field+`/`+field`/`field-` modifier keys on update; the
  // `:isset` lock must catch those too, not only the bare field name.
  for (const body of [
    { "monthly_quota_used-": 3 },
    { "monthly_quota_used+": 5 },
    { "tier+": "pro" },
    { "+tier": "pro" },
    { "quota_period-": "2026-12" },
  ]) {
    it(`a user cannot change plan fields with ${Object.keys(body)[0]}`, async () => {
      const a = await makeUser();
      await a.client
        .collection("users")
        .update(a.id, body)
        .catch(() => null); // rejected or ignored: either way, nothing changes
      const reread = await h.pb.collection("users").getOne(a.id);
      expect(reread.tier).toBe("standard");
      expect(reread.monthly_quota_used).toBe(3);
      expect(reread.quota_period).toBe("2026-12");
    });
  }

  it("a user can still update other own fields", async () => {
    const a = await makeUser();
    await a.client
      .collection("users")
      .update(a.id, { reader_prefs: { theme: "dark" } });
    const reread = await h.pb.collection("users").getOne(a.id);
    expect(reread.reader_prefs).toEqual({ theme: "dark" });
  });

  it("a user cannot update another user's tier", async () => {
    const owner = await makeUser();
    const intruder = await makeUser();
    await expect(
      intruder.client.collection("users").update(owner.id, { tier: "pro" }),
    ).rejects.toThrow();
    const reread = await h.pb.collection("users").getOne(owner.id);
    expect(reread.tier).toBe("standard");
  });

  it("signup cannot choose a tier", async () => {
    const address = email("signup-pro");
    await expect(
      new PocketBase(h.url).collection("users").create({
        email: address,
        password: PASSWORD,
        passwordConfirm: PASSWORD,
        tier: "pro",
      }),
    ).rejects.toThrow();
    const found = await h.pb
      .collection("users")
      .getList(1, 1, { filter: h.pb.filter("email = {:e}", { e: address }) });
    expect(found.totalItems).toBe(0);
  });

  it("signup cannot set usage, period or a stored key", async () => {
    for (const extra of [
      { monthly_quota_used: 0 },
      { quota_period: "2026-12" },
      { ai_key_enc: "x" },
    ]) {
      await expect(
        new PocketBase(h.url).collection("users").create({
          email: email("signup-extra"),
          password: PASSWORD,
          passwordConfirm: PASSWORD,
          ...extra,
        }),
      ).rejects.toThrow();
    }
  });

  it("signup without plan fields works", async () => {
    const created = await new PocketBase(h.url).collection("users").create({
      email: email("signup-ok"),
      password: PASSWORD,
      passwordConfirm: PASSWORD,
    });
    const reread = await h.pb.collection("users").getOne(created.id);
    expect(reread.tier).toBe("");
  });

  it("the service client can set tier and usage", async () => {
    const a = await makeUser();
    await h.pb.collection("users").update(a.id, {
      tier: "pro",
      monthly_quota_used: 7,
      quota_period: "2027-01",
    });
    const reread = await h.pb.collection("users").getOne(a.id);
    expect(reread.tier).toBe("pro");
    expect(reread.monthly_quota_used).toBe(7);
    expect(reread.quota_period).toBe("2027-01");
  });
});

describe("users plan-field lock migration", () => {
  const PB_BIN = process.env.PB_BIN ?? "pocketbase/pocketbase";
  const MIGRATIONS_SRC = "pocketbase/pb_migrations";
  const LOCK_FILE = "1720500000_users_lock_plan_fields.js";
  const LOCK_CONDITIONS =
    "@request.body.tier:isset = false && @request.body.monthly_quota_used:isset = false && @request.body.quota_period:isset = false && @request.body.ai_key_enc:isset = false";

  it("appends the lock to the existing rules", async () => {
    const users = await h.pb.collections.getOne("users");
    expect(users.updateRule).toBe(
      `(id = @request.auth.id) && ${LOCK_CONDITIONS}`,
    );
    expect(users.createRule).toBe(LOCK_CONDITIONS);
  });

  it("down restores the previous rules", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-lock-migrations-"));
    // `down 1` reverts the newest migration, so stop at the lock.
    for (const f of readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js") && f <= LOCK_FILE)
      .sort()) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-lock-data-"));
    const h1 = await startEphemeralPb({ dir: dataDir, migrationsDir });
    // Guard: the lock is applied, so the revert below undoes it and not an
    // earlier migration.
    expect((await h1.pb.collections.getOne("users")).createRule).toBe(
      LOCK_CONDITIONS,
    );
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
      migrationsDir: mkdtempSync(join(tmpdir(), "pb-lock-empty-")),
    });
    const users = await h2.pb.collections.getOne("users");
    expect(users.updateRule).toBe("id = @request.auth.id");
    expect(users.createRule).toBe("");
    await h2.stop();
  }, 30000);
});
