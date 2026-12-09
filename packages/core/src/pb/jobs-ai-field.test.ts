import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";

// `jobs.ai` tells the worker whether to run the AI provider for a job. Set at
// capture: true on self-hosted, false on hosted.

let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

function job(ai?: boolean) {
  return {
    user: "someone",
    canonical_url: `https://example.com/ai-${Date.now()}-${Math.random()}`,
    type: "extract",
    status: "queued",
    attempts: 0,
    ...(ai === undefined ? {} : { ai }),
  };
}

describe("jobs.ai field", () => {
  it("stores true", async () => {
    const j = await h.pb.collection("jobs").create(job(true));
    expect(j.ai).toBe(true);
  });

  it("is false when not set", async () => {
    const j = await h.pb.collection("jobs").create(job());
    expect(j.ai).toBe(false);
  });
});

describe("jobs.ai migration", () => {
  const PB_BIN = process.env.PB_BIN ?? "pocketbase/pocketbase";
  const MIGRATIONS_SRC = "pocketbase/pb_migrations";
  const FILE = "1720800000_jobs_ai.js";

  it("marks jobs from before it as AI jobs (they always ran AI)", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-jobs-ai-backfill-"));
    const files = readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js"))
      .sort();
    for (const f of files.filter((f) => f < FILE)) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-jobs-ai-backfill-data-"));
    const before = await startEphemeralPb({ dir: dataDir, migrationsDir });
    const ids: Record<string, string> = {};
    for (const status of ["queued", "failed", "done"]) {
      const { ai: _ai, ...fields } = job();
      ids[status] = (
        await before.pb.collection("jobs").create({ ...fields, status })
      ).id;
    }
    await before.stop();

    copyFileSync(join(MIGRATIONS_SRC, FILE), join(migrationsDir, FILE));
    const after = await startEphemeralPb({ dir: dataDir, migrationsDir });
    for (const id of Object.values(ids)) {
      expect((await after.pb.collection("jobs").getOne(id)).ai).toBe(true);
    }
    await after.stop();
  }, 60000);

  it("down removes the field", async () => {
    const migrationsDir = mkdtempSync(join(tmpdir(), "pb-jobs-ai-migrations-"));
    // `down 1` reverts the newest migration, so stop at this one.
    for (const f of readdirSync(MIGRATIONS_SRC)
      .filter((f) => f.endsWith(".js") && f <= FILE)
      .sort()) {
      copyFileSync(join(MIGRATIONS_SRC, f), join(migrationsDir, f));
    }
    const dataDir = mkdtempSync(join(tmpdir(), "pb-jobs-ai-data-"));
    const fieldNames = async (pb: PbHandle["pb"]) =>
      (await pb.collections.getOne("jobs")).fields.map(
        (f: { name: string }) => f.name,
      );
    const h1 = await startEphemeralPb({ dir: dataDir, migrationsDir });
    expect(await fieldNames(h1.pb)).toContain("ai");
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
      migrationsDir: mkdtempSync(join(tmpdir(), "pb-jobs-ai-empty-")),
    });
    expect(await fieldNames(h2.pb)).not.toContain("ai");
    await h2.stop();
  }, 30000);
});
