import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startEphemeralPb, type PbHandle } from "../pb/test-harness.js";
import { handleCapture, pbEnqueue } from "./handle-capture.js";
import PocketBase from "pocketbase";

// The production capture route runs handleCapture with `locals.pb` — a client
// authenticated as the end user, NOT a superuser — for the cache lookup and the
// article, and enqueues the job through the service client (users may not
// create jobs themselves).
let h: PbHandle;
let userClient: PocketBase;
let userId: string;

beforeAll(async () => {
  h = await startEphemeralPb();
  const email = `cap${Date.now()}@test.local`;
  const u = await h.pb.collection("users").create({
    email,
    password: "password12345",
    passwordConfirm: "password12345",
    tier: "standard",
  });
  userId = u.id;
  userClient = new PocketBase(h.url);
  await userClient.collection("users").authWithPassword(email, "password12345");
}, 30000);
afterAll(() => h?.stop());

describe("handleCapture via a user-scoped client", () => {
  it("saves with the user's client and enqueues via the service client", async () => {
    const r = await handleCapture(
      userClient,
      userId,
      "https://example.com/userauth",
      { ai: false, enqueue: pbEnqueue(h.pb) },
    );
    expect(r.status).toBe(200);
    const job = await h.pb
      .collection("jobs")
      .getFirstListItem(`canonical_url = "https://example.com/userauth"`);
    expect(job.status).toBe("queued");
    expect(job.user).toBe(userId);
    expect(job.ai).toBe(false);
    const article = await userClient
      .collection("articles")
      .getOne(r.body.articleId!);
    expect(article.user).toBe(userId);
  });
});
