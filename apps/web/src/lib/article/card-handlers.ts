import type PocketBase from "pocketbase";
import {
  archiveArticle,
  unarchiveArticle,
  addArticleToCollection,
} from "./card-actions.js";
import { deleteArticle } from "./delete.js";
import { retryArticle } from "./retry.js";

export type CardActionDeps = {
  /** Re-read the list after a successful mutation (invalidateAll or a page's own load). */
  refresh: () => Promise<unknown>;
  /** Show a message in the page's alert slot; "" clears it. */
  onError: (message: string) => void;
  fetch?: typeof fetch;
};

// The ⋯ menu handlers every article grid shares (home, library, collection
// detail), so each page reports failures the same way.
export function createCardActions(pb: PocketBase, deps: CardActionDeps) {
  const fetchFn = deps.fetch ?? fetch;

  async function act(run: () => Promise<void>, failure: string) {
    deps.onError("");
    try {
      await run();
    } catch {
      deps.onError(failure);
      return;
    }
    // The mutation landed; a failed refresh only means a stale view, which
    // the next load or realtime event fixes. Don't call it a failed action.
    try {
      await deps.refresh();
    } catch (err) {
      console.error(err);
    }
  }

  return {
    onArchive: (id: string) =>
      act(() => archiveArticle(pb, id), "Couldn't archive that. Try again."),
    onUnarchive: (id: string) =>
      act(
        () => unarchiveArticle(pb, id),
        "Couldn't unarchive that. Try again.",
      ),
    onDelete: (id: string) =>
      act(() => deleteArticle(pb, id), "Couldn't delete that. Try again."),
    onAddToCollection: (articleId: string, collectionId: string) =>
      act(
        () => addArticleToCollection(pb, articleId, collectionId),
        "Couldn't add that to the collection. Try again.",
      ),
    onRetry: (id: string) => {
      retryArticle(fetchFn, id).catch(console.error);
    },
  };
}
