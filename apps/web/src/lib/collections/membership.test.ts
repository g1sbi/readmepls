import { describe, it, expect, vi } from "vitest";
import type PocketBase from "pocketbase";
import { loadMembership } from "./membership.js";

function fakePb(getFullList: ReturnType<typeof vi.fn>) {
  return {
    filter: (expr: string, params: Record<string, string>) =>
      `${expr}|${JSON.stringify(params)}`,
    collection: vi.fn(() => ({ getFullList })),
  } as unknown as PocketBase & { collection: ReturnType<typeof vi.fn> };
}

describe("loadMembership", () => {
  it("returns the ids of the collections holding the article", async () => {
    const getFullList = vi
      .fn()
      .mockResolvedValue([{ collection: "c1" }, { collection: "c3" }]);
    const pb = fakePb(getFullList);
    expect(await loadMembership(pb, "a1")).toEqual(new Set(["c1", "c3"]));
    expect(pb.collection).toHaveBeenCalledWith("collection_items");
    expect(getFullList).toHaveBeenCalledWith({
      filter: 'article = {:a}|{"a":"a1"}',
      fields: "collection",
      requestKey: null,
    });
  });

  it("gives an empty set when the fetch fails, so the menu still works", async () => {
    const pb = fakePb(vi.fn().mockRejectedValue(new Error("offline")));
    expect(await loadMembership(pb, "a1")).toEqual(new Set());
  });
});
