import { describe, it, expect, vi } from "vitest";
import { ClientResponseError } from "pocketbase";
import {
  loadArticleTags,
  loadTagOptions,
  loadManualTagsByArticle,
  findOrCreateTag,
  linkTag,
  unlinkTag,
} from "./actions.js";

type Coll = Record<string, ReturnType<typeof vi.fn>>;
function fakePb(cols: Record<string, Coll>, uid: string | null = "u1") {
  return {
    authStore: { model: uid ? { id: uid } : null },
    filter: (raw: string, params: Record<string, unknown>) =>
      `${raw} ${JSON.stringify(params)}`,
    collection: (name: string) => cols[name]!,
  } as never;
}
const notFound = () =>
  new ClientResponseError({ status: 404, response: {}, url: "" });

describe("tags actions", () => {
  it("loads an article's manual tags with their link ids", async () => {
    const getFullList = vi
      .fn()
      .mockResolvedValue([
        { id: "l1", expand: { tag: { id: "t1", name: "optics" } } },
      ]);
    const tags = await loadArticleTags(
      fakePb({ article_tags: { getFullList } }),
      "a1",
    );
    expect(tags).toEqual([{ id: "t1", name: "optics", linkId: "l1" }]);
    const opts = getFullList.mock.calls[0]![0];
    expect(opts.expand).toBe("tag");
    expect(opts.filter).toContain('"src":"manual"');
    expect(opts.filter).toContain('"id":"a1"');
  });

  it("counts how many articles use each tag, manual links only", async () => {
    const tags = {
      getFullList: vi.fn().mockResolvedValue([
        { id: "t1", name: "optics" },
        { id: "t2", name: "history" },
        { id: "t3", name: "unused" },
      ]),
    };
    const links = {
      getFullList: vi
        .fn()
        .mockResolvedValue([{ tag: "t1" }, { tag: "t1" }, { tag: "t2" }]),
    };
    const out = await loadTagOptions(fakePb({ tags, article_tags: links }));
    expect(out).toEqual([
      { id: "t1", name: "optics", count: 2 },
      { id: "t2", name: "history", count: 1 },
      { id: "t3", name: "unused", count: 0 },
    ]);
    const linkOpts = links.getFullList.mock.calls[0]![0];
    expect(linkOpts.fields).toBe("tag");
    expect(linkOpts.filter).toContain('"src":"manual"');
  });

  it("reuses a tag whose slug already exists", async () => {
    const tags = {
      getFirstListItem: vi.fn().mockResolvedValue({ id: "t1", name: "Optics" }),
      create: vi.fn(),
    };
    const tag = await findOrCreateTag(fakePb({ tags }), "optics ");
    expect(tag).toEqual({ id: "t1", name: "Optics" });
    expect(tags.create).not.toHaveBeenCalled();
    expect(tags.getFirstListItem.mock.calls[0]![0]).toContain(
      '"slug":"optics"',
    );
  });

  it("creates a tag, keeping the typed case, when none matches", async () => {
    const tags = {
      getFirstListItem: vi.fn().mockRejectedValue(notFound()),
      create: vi.fn().mockResolvedValue({ id: "t9", name: "Fluid Dynamics" }),
    };
    const tag = await findOrCreateTag(fakePb({ tags }), "Fluid Dynamics");
    expect(tag).toEqual({ id: "t9", name: "Fluid Dynamics" });
    expect(tags.create).toHaveBeenCalledWith({
      user: "u1",
      name: "Fluid Dynamics",
      slug: "fluid-dynamics",
    });
  });

  it("rethrows a lookup failure that is not a 404", async () => {
    const tags = {
      getFirstListItem: vi
        .fn()
        .mockRejectedValue(
          new ClientResponseError({ status: 500, response: {}, url: "" }),
        ),
      create: vi.fn(),
    };
    await expect(findOrCreateTag(fakePb({ tags }), "x")).rejects.toThrow();
    expect(tags.create).not.toHaveBeenCalled();
  });

  it("refuses a name with no usable slug", async () => {
    const tags = { getFirstListItem: vi.fn(), create: vi.fn() };
    await expect(findOrCreateTag(fakePb({ tags }), "  !! ")).rejects.toThrow();
  });

  it("links a tag as manual and returns the link id", async () => {
    const create = vi.fn().mockResolvedValue({ id: "l7" });
    const id = await linkTag(fakePb({ article_tags: { create } }), "a1", "t1");
    expect(id).toBe("l7");
    expect(create).toHaveBeenCalledWith({
      article: "a1",
      tag: "t1",
      source: "manual",
      confidence: 1,
    });
  });

  it("unlinks by link id", async () => {
    const del = vi.fn().mockResolvedValue(undefined);
    await unlinkTag(fakePb({ article_tags: { delete: del } }), "l7");
    expect(del).toHaveBeenCalledWith("l7");
  });
});

describe("loadManualTagsByArticle", () => {
  it("makes no request for no articles", async () => {
    const collection = vi.fn();
    const pb = { collection, filter: vi.fn() } as never;
    expect(await loadManualTagsByArticle(pb, [])).toEqual({});
    expect(collection).not.toHaveBeenCalled();
  });

  it("groups manual tag names by article in one request", async () => {
    const getFullList = vi.fn().mockResolvedValue([
      { article: "a1", expand: { tag: { name: "optics" } } },
      { article: "a2", expand: { tag: { name: "waves" } } },
      { article: "a1", expand: { tag: { name: "light" } } },
    ]);
    const pb = fakePb({ article_tags: { getFullList } });
    expect(await loadManualTagsByArticle(pb, ["a1", "a2"])).toEqual({
      a1: ["optics", "light"],
      a2: ["waves"],
    });
    expect(getFullList).toHaveBeenCalledTimes(1);
    const opts = getFullList.mock.calls[0]![0];
    expect(opts.expand).toBe("tag");
    expect(opts.filter).toContain('"src":"manual"');
    expect(opts.filter).toContain('"a0":"a1"');
    expect(opts.filter).toContain('"a1":"a2"');
  });

  it("splits large id lists into chunks of 50 and merges the results", async () => {
    const ids = Array.from({ length: 120 }, (_, i) => `id${i}`);
    // Each chunk answers with one tag for the first id in its filter.
    const getFullList = vi.fn(async (opts: { filter: string }) => {
      const first = /"a0":"(id\d+)"/.exec(opts.filter)![1];
      return [{ article: first, expand: { tag: { name: `t-${first}` } } }];
    });
    const pb = fakePb({ article_tags: { getFullList } });
    const result = await loadManualTagsByArticle(pb, ids);
    expect(getFullList).toHaveBeenCalledTimes(3);
    const filters = getFullList.mock.calls.map((c) => c[0].filter);
    expect(filters[0]).toContain('"a49":"id49"');
    expect(filters[0]).not.toContain("a50");
    expect(filters[2]).toContain('"a19":"id119"');
    expect(filters[2]).not.toContain("a20");
    expect(result).toEqual({
      id0: ["t-id0"],
      id50: ["t-id50"],
      id100: ["t-id100"],
    });
  });
});
