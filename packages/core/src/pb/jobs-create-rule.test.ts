import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";
import PocketBase from "pocketbase";

// Only the service client (superuser) may enqueue a job, so a user can't
// create jobs directly through the PocketBase API (and, say, flag their own
// job for AI).

const PASSWORD = "password12345";
let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

describe("jobs create rule", () => {
  it("a signed-in user cannot create a job", async () => {
    const email = `jobs-${Date.now()}@test.local`;
    const u = await h.pb.collection("users").create({
      email,
      password: PASSWORD,
      passwordConfirm: PASSWORD,
    });
    const client = new PocketBase(h.url);
    await client.collection("users").authWithPassword(email, PASSWORD);
    const url = `https://example.com/direct-${Date.now()}`;

    await expect(
      client.collection("jobs").create({
        user: u.id,
        canonical_url: url,
        type: "extract",
        status: "queued",
        attempts: 0,
      }),
    ).rejects.toThrow();
    const found = await h.pb.collection("jobs").getList(1, 1, {
      filter: h.pb.filter("canonical_url = {:u}", { u: url }),
    });
    expect(found.totalItems).toBe(0);
  });

  it("the service client can create a job", async () => {
    const job = await h.pb.collection("jobs").create({
      user: "someone",
      canonical_url: `https://example.com/svc-${Date.now()}`,
      type: "extract",
      status: "queued",
      attempts: 0,
    });
    expect(job.status).toBe("queued");
  });
});

describe("jobs service-only create migration", () => {
  const PB_BIN = process.env.PB_BIN ?? "pocketbase/pocketbase";
  const MIGRATIONS_SRC = "pocketbase/pb_migrations";
  const FILE = "1720700000_jobs_service_only_create.js";

  it("down restores the user-scoped create rule", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-jobs-migrations-"));
    // `down 1` reverts the newest migration, so stop at this one.
    for (const f of readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js") && f <= FILE)
      .sort()) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-jobs-data-"));
    const h1 = await startEphemeralPb({ dir: dataDir, migrationsDir });
    // Guard: the migration is applied, so the revert below undoes it.
    expect((await h1.pb.collections.getOne("jobs")).createRule).toBeNull();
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
      migrationsDir: mkdtempSync(join(tmpdir(), "pb-jobs-empty-")),
    });
    expect((await h2.pb.collections.getOne("jobs")).createRule).toBe(
      '@request.auth.id != "" && user = @request.auth.id',
    );
    await h2.stop();
  }, 30000);
});
