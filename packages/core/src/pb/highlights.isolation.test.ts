import { describe, it, expect, beforeAll, afterAll } from "vitest";
import PocketBase from "pocketbase";
import { startEphemeralPb, type PbHandle } from "./test-harness.js";

// /highlights (#36) lists with no user filter of its own: these rules are all
// that keeps one reader's highlights and notes from another.
let h: PbHandle;
beforeAll(async () => {
  h = await startEphemeralPb();
}, 30000);
afterAll(() => h?.stop());

async function reader(name: string) {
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
  const article = await client.collection("articles").create({
    user: id,
    url: "https://example.com/same",
    status: "unread",
  });
  const highlight = await client.collection("highlights").create({
    user: id,
    article: article.id,
    text: `${name}'s passage`,
    color: "amber",
    note: `${name}'s note`,
  });
  return { client, highlight };
}

describe("highlights", () => {
  it("a reader lists and opens only their own", async () => {
    const a = await reader("a");
    const b = await reader("b");
    const list = await a.client
      .collection("highlights")
      .getList(1, 30, { sort: "-created", expand: "article.content.source" });
    expect(list.items.map((x) => x.text)).toEqual(["a's passage"]);
    expect(list.totalItems).toBe(1);
    await expect(
      a.client.collection("highlights").getOne(b.highlight.id),
    ).rejects.toMatchObject({ status: 404 });
    const anonymous = await new PocketBase(h.url)
      .collection("highlights")
      .getList(1, 30);
    expect(anonymous.items).toEqual([]);
  });
});
