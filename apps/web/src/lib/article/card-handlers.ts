import type PocketBase from "pocketbase";
import { invalidate } from "$app/navigation";
import { COLLECTIONS_DEP } from "$lib/collections/dep.js";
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

  async function act(
    run: () => Promise<void>,
    failure: string,
    changesCounts = false,
  ) {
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
      await Promise.all([
        deps.refresh(),
        // The shell's counts come from the root layout, which a page that
        // refetches only its own list doesn't re-run.
        changesCounts && invalidate(COLLECTIONS_DEP),
      ]);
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
      act(
        () => deleteArticle(pb, id),
        "Couldn't delete that. Try again.",
        true,
      ),
    onAddToCollection: (articleId: string, collectionId: string) =>
      act(
        () => addArticleToCollection(pb, articleId, collectionId),
        "Couldn't add that to the collection. Try again.",
        true,
      ),
    onRetry: (id: string) => {
      retryArticle(fetchFn, id).catch(console.error);
    },
  };
}
