import { describe, it, expect, vi } from "vitest";
import type PocketBase from "pocketbase";
import {
  archiveArticle,
  unarchiveArticle,
  addArticleToCollection,
} from "./card-actions.js";

function fakePb() {
  const update = vi.fn(async () => ({}));
  const create = vi.fn(async () => ({}));
  const getList = vi.fn(async () => ({ items: [] as unknown[] }));
  const collection = vi.fn(() => ({ update, create, getList }));
  const filter = vi.fn(
    (q: string, p: Record<string, string>) => `${q} ${JSON.stringify(p)}`,
  );
  return {
    pb: { collection, filter } as unknown as PocketBase,
    collection,
    update,
    create,
    getList,
    filter,
  };
}

describe("card actions", () => {
  it("archiveArticle sets status archived", async () => {
    const { pb, collection, update } = fakePb();
    await archiveArticle(pb, "a1");
    expect(collection).toHaveBeenCalledWith("articles");
    expect(update).toHaveBeenCalledWith("a1", { status: "archived" });
  });

  it("unarchiveArticle sets status unread", async () => {
    const { pb, collection, update } = fakePb();
    await unarchiveArticle(pb, "a1");
    expect(collection).toHaveBeenCalledWith("articles");
    expect(update).toHaveBeenCalledWith("a1", { status: "unread" });
  });

  it("addArticleToCollection creates a collection_items row", async () => {
    const { pb, collection, create } = fakePb();
    await addArticleToCollection(pb, "a1", "c1");
    expect(collection).toHaveBeenCalledWith("collection_items");
    expect(create).toHaveBeenCalledWith({
      collection: "c1",
      article: "a1",
      order: 0,
    });
  });

  it("addArticleToCollection skips a pair that's already in the collection", async () => {
    const { pb, create, getList, filter } = fakePb();
    getList.mockResolvedValueOnce({ items: [{ id: "ci1" }] });
    await addArticleToCollection(pb, "a1", "c1");
    expect(filter).toHaveBeenCalledWith(
      "collection = {:cid} && article = {:aid}",
      { cid: "c1", aid: "a1" },
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("propagates PocketBase errors", async () => {
    const { pb, update } = fakePb();
    update.mockRejectedValueOnce(new Error("403"));
    await expect(archiveArticle(pb, "a1")).rejects.toThrow("403");
  });
});
