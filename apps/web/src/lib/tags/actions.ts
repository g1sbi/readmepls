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

// PocketBase caps a filter's length, so a big collection's ids go out in
// batches rather than one giant OR.
const TAG_LOOKUP_CHUNK = 50;

/** Manual tag names for a whole page of articles, grouped by article id in
 *  link order. One request per 50 articles; the OR is built from
 *  placeholders, never ids interpolated into the filter. */
export async function loadManualTagsByArticle(
  pb: PocketBase,
  articleIds: string[],
): Promise<Record<string, string[]>> {
  const chunks: string[][] = [];
  for (let i = 0; i < articleIds.length; i += TAG_LOOKUP_CHUNK)
    chunks.push(articleIds.slice(i, i + TAG_LOOKUP_CHUNK));
  const results = await Promise.all(
    chunks.map((ids) => loadManualTagChunk(pb, ids)),
  );
  return Object.assign({}, ...results);
}

async function loadManualTagChunk(
  pb: PocketBase,
  articleIds: string[],
): Promise<Record<string, string[]>> {
  const params: Record<string, string> = { src: MANUAL };
  const ors = articleIds.map((id, i) => {
    params[`a${i}`] = id;
    return `article = {:a${i}}`;
  });
  const links = await pb.collection("article_tags").getFullList({
    filter: pb.filter(`source = {:src} && (${ors.join(" || ")})`, params),
    expand: "tag",
    sort: "created",
  });
  const byArticle: Record<string, string[]> = {};
  for (const l of links) {
    const name = l.expand?.tag?.name as string | undefined;
    if (!name) continue;
    (byArticle[l.article as string] ??= []).push(name);
  }
  return byArticle;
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
