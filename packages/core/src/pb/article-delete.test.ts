import { describe, it, expect, beforeAll, afterAll } from "vitest";
import PocketBase from "pocketbase";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";

// #7: "failed extractions can't be deleted". The owner must be able to delete
// an article in every state a capture can leave it in, with everything that
// can hang off it.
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
afterAll(() => h.stop());

async function article(status: "none" | "ok" | "partial" | "failed") {
  const url = `https://example.com/${status}`;
  const content =
    status === "none"
      ? null
      : await h.pb.collection("content").create({
          canonical_url: url,
          content_hash: status,
          source_type: "article",
          title: status,
          extract_status: status,
        });
  const a = await h.pb.collection("articles").create({
    user: uid,
    url,
    status: "unread",
    ...(content ? { content: content.id } : {}),
  });
  await h.pb.collection("jobs").create({
    user: uid,
    canonical_url: url,
    type: "extract",
    status: status === "failed" ? "failed" : "done",
    ...(content ? { content: content.id } : {}),
  });
  const tag = await user
    .collection("tags")
    .create({ user: uid, name: status, slug: status });
  await user
    .collection("article_tags")
    .create({ article: a.id, tag: tag.id, source: "user" });
  const col = await user
    .collection("collections")
    .create({ user: uid, name: status, slug: status, order: 0 });
  await user
    .collection("collection_items")
    .create({ collection: col.id, article: a.id, order: 0 });
  return a.id;
}

describe("deleting an article as its owner", () => {
  it.each(["none", "ok", "partial", "failed"] as const)(
    "works when its extraction is %s",
    async (status) => {
      const id = await article(status);
      await user.collection("articles").delete(id);
      const left = await h.pb
        .collection("articles")
        .getFullList({ filter: `id = "${id}"` });
      expect(left).toEqual([]);
    },
  );
});
