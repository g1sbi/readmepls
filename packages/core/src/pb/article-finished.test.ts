import { describe, it, expect, beforeAll, afterAll } from "vitest";
import PocketBase from "pocketbase";
import { FINISHED_THRESHOLD } from "../library/progress.js";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";

// #35: the server records when an article was first finished. Goals and recaps
// count on it, so a reread must not move it and a client must not forge it.
let h: PbHandle;
let user: PocketBase;
let uid: string;

beforeAll(async () => {
  h = await startEphemeralPb();
  uid = (
    await h.pb.collection("users").create({
      email: "a@test.local",
      password: "password12345",
      passwordConfirm: "password12345",
      verified: true,
    })
  ).id;
  user = new PocketBase(h.url);
  await user
    .collection("users")
    .authWithPassword("a@test.local", "password12345");
}, 30000);
afterAll(() => h?.stop());

let n = 0;
const create = (over: Record<string, unknown> = {}) =>
  user.collection("articles").create({
    user: uid,
    url: `https://example.com/${n++}`,
    status: "unread",
    progress: 0,
    ...over,
  });
const update = (id: string, body: Record<string, unknown>) =>
  user.collection("articles").update(id, body);

describe("articles.finished_at", () => {
  it("is set when progress first reaches the finished threshold, not before", async () => {
    const a = await create();
    expect(a.finished_at).toBe("");
    const almost = await update(a.id, { progress: FINISHED_THRESHOLD - 0.01 });
    expect(almost.finished_at).toBe("");
    const before = Date.now();
    const done = await update(a.id, { progress: FINISHED_THRESHOLD });
    const at = new Date(String(done.finished_at).replace(" ", "T")).getTime();
    expect(Math.abs(at - before)).toBeLessThan(10_000);
  });

  it("keeps the first date through a reread and an archive", async () => {
    const a = await create();
    const first = (await update(a.id, { progress: 1 })).finished_at;
    expect(first).toMatch(/^\d{4}-/);
    await new Promise((r) => setTimeout(r, 20));
    expect((await update(a.id, { progress: 0.1 })).finished_at).toBe(first);
    expect((await update(a.id, { progress: 1 })).finished_at).toBe(first);
    expect((await update(a.id, { status: "archived" })).finished_at).toBe(
      first,
    );
  });

  it("is set on an article created already finished", async () => {
    expect((await create({ progress: 1 })).finished_at).toMatch(/^\d{4}-/);
  });

  it("can't be written by the client", async () => {
    const finished_at = "2020-01-01 00:00:00.000Z";
    await expect(create({ finished_at })).rejects.toThrow();
    const a = await create();
    await expect(update(a.id, { finished_at })).rejects.toThrow();
    await update(a.id, { progress: 1 });
    await expect(update(a.id, { finished_at: "" })).rejects.toThrow();
  });
});
