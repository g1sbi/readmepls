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
