import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import { z } from "zod";
import { newShareToken } from "@readmepls/core";
import { servicePb } from "$lib/server/pb.js";
import { shareDto, shareRecord } from "$lib/server/share-url.js";
import { requireVerified } from "$lib/server/require-verified.js";

const Body = z.object({ articleId: z.string().min(1) });

export const POST: RequestHandler = async ({ request, locals, url }) => {
  if (!locals.userId) throw error(401, "unauthenticated");
  // Sharing is a cookie-session action; extension tokens can't.
  if (locals.viaBearer) throw error(403, "forbidden");
  requireVerified(locals, process.env.SELF_HOSTED === "true");

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw error(400, "missing articleId");

  // Ownership is proven by reading the article with the caller's own client
  // (articles API rules), never by trusting the body.
  const article = await locals.pb
    .collection("articles")
    .getOne(parsed.data.articleId)
    .catch(() => null);
  if (!article) throw error(404, "not found");
  if (article.is_private) {
    return json(
      { error: "Private articles can't be shared." },
      { status: 409 },
    );
  }

  // createRule is null, so shares are written (and content read) with the
  // service client.
  const svc = await servicePb();

  // Mirror the public page's gate: an article with no content, or whose
  // extraction failed, would give a link that only ever 404s.
  const notYet = () =>
    json({ error: "This article can't be shared yet." }, { status: 409 });
  const contentId = typeof article.content === "string" ? article.content : "";
  if (!contentId) return notYet();
  const content = await svc
    .collection("content")
    .getOne(contentId)
    .catch(() => null);
  if (!content || content.extract_status === "failed") return notYet();

  const existing = () =>
    svc
      .collection("shares")
      .getFirstListItem(svc.filter("article = {:a}", { a: article.id }))
      .catch(() => null);
  let share = await existing();
  if (!share) {
    try {
      share = await svc.collection("shares").create({
        token: newShareToken(),
        user: locals.userId,
        article: article.id,
        include_highlights: true,
        include_notes: true,
      });
    } catch (e) {
      // A concurrent request may have created it first (unique per article).
      share = await existing();
      if (!share) throw e;
    }
  }

  return json(shareDto(shareRecord.parse(share), url.origin));
};
