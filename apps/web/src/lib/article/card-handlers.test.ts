import { describe, it, expect, vi, beforeEach } from "vitest";
import type PocketBase from "pocketbase";

const { archiveArticle, unarchiveArticle, addArticleToCollection } = vi.hoisted(
  () => ({
    archiveArticle: vi.fn(),
    unarchiveArticle: vi.fn(),
    addArticleToCollection: vi.fn(),
  }),
);
const { deleteArticle } = vi.hoisted(() => ({ deleteArticle: vi.fn() }));
const { retryArticle } = vi.hoisted(() => ({ retryArticle: vi.fn() }));
vi.mock("./card-actions.js", () => ({
  archiveArticle,
  unarchiveArticle,
  addArticleToCollection,
}));
vi.mock("./delete.js", () => ({ deleteArticle }));
vi.mock("./retry.js", () => ({ retryArticle }));

import { invalidate } from "$app/navigation";
import { COLLECTIONS_DEP } from "$lib/collections/dep.js";
import { createCardActions } from "./card-handlers.js";

const pb = {} as PocketBase;

function setup() {
  const refresh = vi.fn(async () => {});
  const onError = vi.fn();
  const fetchFn = vi.fn() as unknown as typeof fetch;
  const actions = createCardActions(pb, { refresh, onError, fetch: fetchFn });
  return { refresh, onError, fetchFn, actions };
}

describe("createCardActions", () => {
  beforeEach(() => {
    for (const m of [
      archiveArticle,
      unarchiveArticle,
      addArticleToCollection,
      deleteArticle,
      retryArticle,
    ])
      m.mockReset().mockResolvedValue(undefined);
  });

  it("mutates then refreshes, clearing any previous error", async () => {
    const { refresh, onError, actions } = setup();
    await actions.onArchive("a1");
    expect(archiveArticle).toHaveBeenCalledWith(pb, "a1");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith("");
    expect(onError).not.toHaveBeenCalledWith(expect.stringMatching(/\S/));
  });

  it.each([
    ["onArchive", archiveArticle, "Couldn't archive that. Try again."],
    ["onUnarchive", unarchiveArticle, "Couldn't unarchive that. Try again."],
    ["onDelete", deleteArticle, "Couldn't delete that. Try again."],
  ] as const)(
    "%s reports a mutation failure in sentence case and skips the refresh",
    async (name, mutation, copy) => {
      const { refresh, onError, actions } = setup();
      mutation.mockRejectedValueOnce(new Error("403"));
      await actions[name]("a1");
      expect(onError).toHaveBeenLastCalledWith(copy);
      expect(refresh).not.toHaveBeenCalled();
    },
  );

  // Home and collection pages refetch only their own list, so the sidebar's
  // counts have to be told separately.
  it.each(["onAddToCollection", "onDelete"] as const)(
    "%s refreshes the shell's collection counts",
    async (name) => {
      const { actions } = setup();
      vi.mocked(invalidate).mockClear();
      await actions[name]("a1", "c1");
      expect(invalidate).toHaveBeenCalledWith(COLLECTIONS_DEP);
    },
  );

  it("leaves the counts alone when the mutation fails", async () => {
    const { actions } = setup();
    vi.mocked(invalidate).mockClear();
    addArticleToCollection.mockRejectedValueOnce(new Error("400"));
    await actions.onAddToCollection("a1", "c1");
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("reports a failed add to a collection", async () => {
    const { onError, actions } = setup();
    addArticleToCollection.mockRejectedValueOnce(new Error("400"));
    await actions.onAddToCollection("a1", "c1");
    expect(addArticleToCollection).toHaveBeenCalledWith(pb, "a1", "c1");
    expect(onError).toHaveBeenLastCalledWith(
      "Couldn't add that to the collection. Try again.",
    );
  });

  it("logs a refresh failure without reporting the mutation as failed", async () => {
    const { refresh, onError, actions } = setup();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    refresh.mockRejectedValueOnce(new Error("offline"));
    await actions.onDelete("a1");
    expect(deleteArticle).toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalledWith(expect.stringMatching(/\S/));
    log.mockRestore();
  });

  it("retries through the injected fetch", async () => {
    const { fetchFn, actions } = setup();
    actions.onRetry("a1");
    expect(retryArticle).toHaveBeenCalledWith(fetchFn, "a1");
  });
});
