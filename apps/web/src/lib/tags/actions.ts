import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import { slugify } from "@readmepls/core";

// Reader-side tag IO. Only manual tags are read or written here; AI tags
// stay read-only and never show in the reader. API rules scope `tags` and
// `article_tags` to the signed-in user, so no user filter is needed.

export type ArticleTag = { id: string; name: string; linkId: string };
export type TagOption = { id: string; name: string; count: number };

const MANUAL = "manual";

export async function loadArticleTags(
  pb: PocketBase,
  articleId: string,
): Promise<ArticleTag[]> {
  const links = await pb.collection("article_tags").getFullList({
    filter: pb.filter("article = {:id} && source = {:src}", {
      id: articleId,
      src: MANUAL,
    }),
    expand: "tag",
  });
  return links.map((l) => ({
    id: l.expand!.tag.id as string,
    name: l.expand!.tag.name as string,
    linkId: l.id,
  }));
}

/** Every tag of the user's, with how many articles carry it by hand. One pass
 *  over the link rows, counted here: a personal library is small enough. */
export async function loadTagOptions(pb: PocketBase): Promise<TagOption[]> {
  const [tags, links] = await Promise.all([
    pb.collection("tags").getFullList({ fields: "id,name" }),
    pb.collection("article_tags").getFullList({
      filter: pb.filter("source = {:src}", { src: MANUAL }),
      fields: "tag",
    }),
  ]);
  const counts = new Map<string, number>();
  for (const l of links) {
    const id = l.tag as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return tags.map((t) => ({
    id: t.id,
    name: t.name as string,
    count: counts.get(t.id) ?? 0,
  }));
}

/** Find the user's tag by slug, or create it with the name as typed. */
export async function findOrCreateTag(
  pb: PocketBase,
  name: string,
): Promise<{ id: string; name: string }> {
  const trimmed = name.trim();
  const slug = slugify(trimmed);
  if (!slug) throw new Error("tag name has no letters or digits");
  try {
    const t = await pb
      .collection("tags")
      .getFirstListItem(pb.filter("slug = {:slug}", { slug }));
    return { id: t.id, name: t.name as string };
  } catch (e) {
    if (!(e instanceof ClientResponseError && e.status === 404)) throw e;
  }
  const uid = pb.authStore.model?.id as string | undefined;
  if (!uid) throw new Error("not signed in");
  const t = await pb
    .collection("tags")
    .create({ user: uid, name: trimmed, slug });
  return { id: t.id, name: t.name as string };
}

export async function linkTag(
  pb: PocketBase,
  articleId: string,
  tagId: string,
): Promise<string> {
  const link = await pb.collection("article_tags").create({
    article: articleId,
    tag: tagId,
    source: MANUAL,
    confidence: 1,
  });
  return link.id;
}

export async function unlinkTag(pb: PocketBase, linkId: string): Promise<void> {
  await pb.collection("article_tags").delete(linkId);
}
