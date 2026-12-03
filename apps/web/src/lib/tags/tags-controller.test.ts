import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./actions.js", () => ({
  loadArticleTags: vi.fn(),
  loadTagOptions: vi.fn(),
  findOrCreateTag: vi.fn(),
  linkTag: vi.fn(),
  unlinkTag: vi.fn(),
}));

import * as io from "./actions.js";
import {
  ArticleTagsController,
  TAG_SAVE_ERROR,
} from "./tags-controller.svelte.js";

const pb = {} as never;
const m = vi.mocked(io);

async function ready() {
  m.loadArticleTags.mockResolvedValue([
    { id: "t1", name: "optics", linkId: "l1" },
  ]);
  m.loadTagOptions.mockResolvedValue([
    { id: "t1", name: "optics", count: 4 },
    { id: "t2", name: "history", count: 9 },
  ]);
  const c = new ArticleTagsController(pb);
  await c.load("a1");
  await c.loadAll();
  return c;
}

describe("ArticleTagsController", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads the article's tags and, on demand, every tag with counts", async () => {
    const c = await ready();
    expect(c.names).toEqual(["optics"]);
    expect(c.onArticleOptions).toEqual([
      { id: "t1", name: "optics", count: 4 },
    ]);
    expect(c.all).toHaveLength(2);
    await c.loadAll();
    expect(m.loadTagOptions).toHaveBeenCalledTimes(1);
  });

  it("ticks a tag at once, then saves it", async () => {
    const c = await ready();
    let resolve!: (id: string) => void;
    m.linkTag.mockReturnValue(new Promise((r) => (resolve = r)));
    const done = c.toggle({ id: "t2", name: "history" }, true);
    expect(c.names).toEqual(["optics", "history"]);
    expect(c.all!.find((t) => t.id === "t2")!.count).toBe(10);
    resolve("l2");
    await done;
    expect(c.onArticle[1]).toEqual({ id: "t2", name: "history", linkId: "l2" });
    expect(m.linkTag).toHaveBeenCalledWith(pb, "a1", "t2");
  });

  it("reverts a failed tick and says so", async () => {
    const c = await ready();
    m.linkTag.mockRejectedValue(new Error("nope"));
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.names).toEqual(["optics"]);
    expect(c.all!.find((t) => t.id === "t2")!.count).toBe(9);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });

  it("unticks at once and puts the tag back if that fails", async () => {
    const c = await ready();
    m.unlinkTag.mockRejectedValue(new Error("nope"));
    const done = c.toggle({ id: "t1", name: "optics" }, false);
    expect(c.names).toEqual([]);
    await done;
    expect(c.names).toEqual(["optics"]);
    expect(c.all!.find((t) => t.id === "t1")!.count).toBe(4);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });

  it("clears the error on the next success", async () => {
    const c = await ready();
    m.linkTag.mockRejectedValueOnce(new Error("nope")).mockResolvedValue("l2");
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.error).toBe(TAG_SAVE_ERROR);
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.error).toBeNull();
  });

  it("creates a new tag and ticks it", async () => {
    const c = await ready();
    m.findOrCreateTag.mockResolvedValue({ id: "t9", name: "Fluids" });
    m.linkTag.mockResolvedValue("l9");
    await c.create("Fluids");
    expect(c.names).toEqual(["optics", "Fluids"]);
    expect(c.all!.find((t) => t.id === "t9")).toEqual({
      id: "t9",
      name: "Fluids",
      count: 1,
    });
  });

  it("ticks an existing tag instead of creating a same-slug twin", async () => {
    const c = await ready();
    m.linkTag.mockResolvedValue("l2");
    await c.create("History");
    expect(m.findOrCreateTag).not.toHaveBeenCalled();
    expect(c.names).toEqual(["optics", "history"]);
  });

  it("does nothing when asked to tick a tag that is already on", async () => {
    const c = await ready();
    await c.toggle({ id: "t1", name: "optics" }, true);
    expect(m.linkTag).not.toHaveBeenCalled();
  });

  it("reports a failed create", async () => {
    const c = await ready();
    m.findOrCreateTag.mockRejectedValue(new Error("nope"));
    await c.create("Fluids");
    expect(c.names).toEqual(["optics"]);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });
});

describe("ArticleTagsController: saves racing unticks", () => {
  const universe = [
    { id: "t1", name: "optics", count: 4 },
    { id: "t2", name: "history", count: 9 },
    { id: "t3", name: "fluids", count: 2 },
  ];

  async function setup(
    onArticle: { id: string; name: string; linkId: string }[],
  ) {
    m.loadArticleTags.mockResolvedValue(onArticle);
    m.loadTagOptions.mockResolvedValue(universe.map((t) => ({ ...t })));
    const c = new ArticleTagsController(pb);
    await c.load("a1");
    await c.loadAll();
    return c;
  }

  beforeEach(() => vi.resetAllMocks());

  it("unticks a tag whose link is still saving, using the real link id", async () => {
    const c = await setup([]);
    let resolve!: (id: string) => void;
    m.linkTag.mockReturnValue(new Promise((r) => (resolve = r)));
    m.unlinkTag.mockResolvedValue(undefined);
    const on = c.toggle({ id: "t2", name: "history" }, true);
    const off = c.toggle({ id: "t2", name: "history" }, false);
    resolve("l2");
    await Promise.all([on, off]);
    expect(c.names).toEqual([]);
    expect(c.error).toBeNull();
    expect(m.unlinkTag).toHaveBeenCalledTimes(1);
    expect(m.unlinkTag).toHaveBeenCalledWith(pb, "l2");
    expect(m.unlinkTag).not.toHaveBeenCalledWith(pb, "");
  });

  it("puts a failed untick back where it was, not at its old index", async () => {
    const c = await setup([
      { id: "t1", name: "optics", linkId: "l1" },
      { id: "t2", name: "history", linkId: "l2" },
    ]);
    let rejectUnlink!: (e: Error) => void;
    m.unlinkTag.mockReturnValue(new Promise((_, r) => (rejectUnlink = r)));
    m.linkTag.mockResolvedValue("l3");
    const off = c.toggle({ id: "t1", name: "optics" }, false);
    await c.toggle({ id: "t3", name: "fluids" }, true);
    rejectUnlink(new Error("nope"));
    await off;
    expect(c.names).toEqual(["optics", "history", "fluids"]);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });

  it("restores a failed untick after the tag it followed, even if that moved", async () => {
    const c = await setup([
      { id: "t2", name: "history", linkId: "l2" },
      { id: "t1", name: "optics", linkId: "l1" },
    ]);
    let rejectUnlink!: (e: Error) => void;
    m.unlinkTag.mockReturnValue(new Promise((_, r) => (rejectUnlink = r)));
    m.linkTag.mockResolvedValue("l3");
    const off = c.toggle({ id: "t1", name: "optics" }, false);
    await c.toggle({ id: "t3", name: "fluids" }, true);
    rejectUnlink(new Error("nope"));
    await off;
    expect(c.names).toEqual(["history", "fluids", "optics"]);
  });

  it("keeps a re-tick when an earlier save fails after its untick", async () => {
    const c = await setup([]);
    let rejectFirst!: (e: Error) => void;
    m.linkTag
      .mockReturnValueOnce(new Promise((_, r) => (rejectFirst = r)))
      .mockResolvedValueOnce("l5");
    const first = c.toggle({ id: "t2", name: "history" }, true);
    const off = c.toggle({ id: "t2", name: "history" }, false);
    const second = c.toggle({ id: "t2", name: "history" }, true);
    await second;
    rejectFirst(new Error("nope"));
    await Promise.all([first, off]);
    expect(c.names).toEqual(["history"]);
    expect(m.unlinkTag).not.toHaveBeenCalled();
  });
});
