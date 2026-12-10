import type PocketBase from "pocketbase";

/**
 * Ids of the collections an article is already in. Best-effort: a failed
 * fetch yields no checks and must never block the actions menu.
 */
export async function loadMembership(
  pb: PocketBase,
  articleId: string,
): Promise<Set<string>> {
  try {
    const rows = await pb.collection("collection_items").getFullList({
      filter: pb.filter("article = {:a}", { a: articleId }),
      fields: "collection",
      // Menus on several cards can open in quick succession; without its own
      // key the SDK would auto-cancel the earlier fetch.
      requestKey: null,
    });
    return new Set(rows.map((r) => String(r.collection)));
  } catch {
    return new Set();
  }
}
