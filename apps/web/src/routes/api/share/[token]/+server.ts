import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import { z } from "zod";
import { isShareToken } from "@readmepls/core";
import {
  shareDto,
  shareRecord,
  type ShareRecord,
} from "$lib/server/share-url.js";

const Body = z.object({
  include_highlights: z.boolean().optional(),
  include_notes: z.boolean().optional(),
});

// The caller's own client reads the share, so the owner-only API rules decide
// whether it exists for them. The token is checked first so junk never
// reaches PocketBase.
async function ownShare(
  locals: App.Locals,
  token: string,
): Promise<ShareRecord> {
  if (!locals.userId) throw error(401, "unauthenticated");
  if (locals.viaBearer) throw error(403, "forbidden");
  if (!isShareToken(token)) throw error(404, "not found");
  const share = await locals.pb
    .collection("shares")
    .getFirstListItem(locals.pb.filter("token = {:t}", { t: token }))
    .catch(() => null);
  if (!share) throw error(404, "not found");
  return shareRecord.parse(share);
}

export const PATCH: RequestHandler = async ({
  params,
  request,
  locals,
  url,
}) => {
  const share = await ownShare(locals, params.token ?? "");
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw error(400, "invalid body");

  // Only the two booleans are ever forwarded, whatever else the body carries.
  const patch: { include_highlights?: boolean; include_notes?: boolean } = {};
  if (parsed.data.include_highlights !== undefined)
    patch.include_highlights = parsed.data.include_highlights;
  if (parsed.data.include_notes !== undefined)
    patch.include_notes = parsed.data.include_notes;
  // Notes hang off highlights, so hiding highlights hides notes too.
  if (patch.include_highlights === false) patch.include_notes = false;

  const updated = shareRecord.parse(
    await locals.pb.collection("shares").update(share.id, patch),
  );
  return json(shareDto({ ...updated, token: share.token }, url.origin));
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
  const share = await ownShare(locals, params.token ?? "");
  await locals.pb.collection("shares").delete(share.id);
  return new Response(null, { status: 204 });
};
