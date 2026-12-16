import { describe, it, expect, beforeAll, afterAll } from "vitest";
import PocketBase from "pocketbase";
import { startEphemeralPb, type PbHandle } from "../pb/test-harness.js";
import { fetchReadingStats } from "./fetch.js";

let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

async function makeUser(name: string) {
  const email = `${name}@test.local`;
  const password = "password12345";
  const { id } = await h.pb.collection("users").create({
    email,
    password,
    passwordConfirm: password,
    verified: true,
  });
  const client = new PocketBase(h.url);
  await client.collection("users").authWithPassword(email, password);
  return { id, client };
}

describe("fetchReadingStats", () => {
  it("reads one user's library and never another's", async () => {
    const me = await makeUser("me");
    const other = await makeUser("other");
    const source = await h.pb.collection("sources").create({
      host: "example.org",
      name: "Example",
      favicon_status: "none",
    });
    const content = await h.pb.collection("content").create({
      canonical_url: "https://example.org/a",
      content_hash: "a",
      source_type: "article",
      title: "Shared page",
      read_time: 12,
      extract_status: "ok",
      source: source.id,
    });
    const save = (user: { id: string }, body: Record<string, unknown>) =>
      h.pb.collection("articles").create({
        user: user.id,
        url: "https://example.org/a",
        status: "unread",
        ...body,
      });
    const mine = await save(me, { content: content.id, progress: 1 });
    await save(me, { progress: 0.5 }); // still extracting: no content yet
    const theirs = await save(other, { content: content.id, progress: 1 });
    const tag = async (
      user: { id: string },
      article: string,
      name: string,
      src: string,
    ) => {
      const t = await h.pb
        .collection("tags")
        .create({ user: user.id, name, slug: name });
      await h.pb
        .collection("article_tags")
        .create({ article, tag: t.id, source: src });
    };
    await tag(me, mine.id, "physics", "manual");
    await tag(me, mine.id, "automatic", "ai");
    await tag(other, theirs.id, "secret", "manual");

    const s = await fetchReadingStats(me.client, new Date(), "UTC");
    expect(s).toMatchObject({
      saved: 2,
      started: 1,
      finished: 1,
      minutes: 12,
      finishedPercent: 50,
      thisWeek: { saved: 2, finished: 1, minutes: 12 },
      longestRead: { articleId: mine.id, title: "Shared page", minutes: 12 },
      topSites: [{ id: source.id, name: "Example", count: 1 }],
    });
    expect(s.topTags.map((t) => t.name)).toEqual(["physics"]);
  });
});
