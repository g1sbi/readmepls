import { error } from "@sveltejs/kit";
import { z } from "zod";
import {
  buildShareCard,
  isShareToken,
  shareDescription,
} from "@readmepls/core";
import { shareUrl } from "$lib/server/share-url.js";
import { servicePb } from "$lib/server/pb.js";
import { tierConfig } from "$lib/server/tier-config.js";
import type { PageServerLoad } from "./$types";

// Only what the load itself branches on; the card DTO parses the rest.
const shareRecord = z.object({
  user: z.string(),
  article: z.string(),
  include_highlights: z.boolean(),
  include_notes: z.boolean(),
});
const articleGate = z.object({
  id: z.string(),
  is_private: z.boolean().nullish(),
  content: z.string().nullish(),
});
const contentGate = z.object({ extract_status: z.string() });

/** A PocketBase "no such record" is an absent share; any other failure is a real outage. */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if ((e as { status?: number } | null)?.status === 404) return null;
    throw e;
  }
}

export const load: PageServerLoad = async ({ params, setHeaders, url }) => {
  // The root layout serializes the signed-in visitor's own data into this
  // HTML, so no shared cache may keep it.
  setHeaders({ "cache-control": "private, no-store" });

  // The format check runs before any query, so a hostile token can never reach
  // a PocketBase filter.
  if (!isShareToken(params.token)) throw error(404, "Not found");

  // The visitor may be signed out or someone else; data is read with the
  // service client and only the card DTO leaves this function.
  const pb = await servicePb();
  const rawShare = await orNull(
    pb
      .collection("shares")
      .getFirstListItem(pb.filter("token = {:t}", { t: params.token })),
  );
  if (!rawShare) throw error(404, "Not found");

  try {
    const share = shareRecord.parse(rawShare);
    const rawArticle = await orNull(
      pb.collection("articles").getOne(share.article),
    );
    if (!rawArticle) throw error(404, "Not found");
    const article = articleGate.parse(rawArticle);
    // Privacy and extraction state are re-checked on every view, so an article
    // that turns private or fails re-extraction kills its existing link.
    if (article.is_private || !article.content) throw error(404, "Not found");

    const rawContent = await orNull(
      pb.collection("content").getOne(article.content),
    );
    if (!rawContent) throw error(404, "Not found");
    if (contentGate.parse(rawContent).extract_status === "failed") {
      throw error(404, "Not found");
    }

    const rawHighlights = share.include_highlights
      ? await pb.collection("highlights").getFullList({
          filter: pb.filter("article = {:a} && user = {:u}", {
            a: article.id,
            u: share.user,
          }),
          sort: "start_offset",
        })
      : [];

    const card = buildShareCard({
      article: rawArticle,
      content: rawContent,
      highlights: rawHighlights,
      includeHighlights: share.include_highlights,
      includeNotes: share.include_notes,
    });

    const origin = (process.env.ORIGIN || url.origin).replace(/\/$/, "");
    return {
      card,
      ogImage: card.heroImage ?? `${origin}/og-default.png`,
      ogUrl: shareUrl(params.token, url.origin),
      description: shareDescription(card.excerpt ?? ""),
      selfHosted: tierConfig().selfHosted,
    };
  } catch (e) {
    // A malformed record is "not shareable", not a 500 with validation details.
    if (e instanceof z.ZodError) throw error(404, "Not found");
    throw e;
  }
};
