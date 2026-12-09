import type PocketBase from "pocketbase";

// Per-article ⋯ menu mutations shared by home, library and collection pages.
// Callers own the follow-up refresh (invalidateAll) and error surfacing.

export async function archiveArticle(
  pb: PocketBase,
  id: string,
): Promise<void> {
  await pb.collection("articles").update(id, { status: "archived" });
}

export async function unarchiveArticle(
  pb: PocketBase,
  id: string,
): Promise<void> {
  await pb.collection("articles").update(id, { status: "unread" });
}

export async function addArticleToCollection(
  pb: PocketBase,
  articleId: string,
  collectionId: string,
): Promise<void> {
  // collection_items has no unique index, so a second add would duplicate the
  // row (and the article) in the collection. Adding twice is a no-op.
  const existing = await pb.collection("collection_items").getList(1, 1, {
    filter: pb.filter("collection = {:cid} && article = {:aid}", {
      cid: collectionId,
      aid: articleId,
    }),
    skipTotal: true,
  });
  if (existing.items.length > 0) return;
  await pb
    .collection("collection_items")
    .create({ collection: collectionId, article: articleId, order: 0 });
}
