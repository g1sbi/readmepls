import { z } from "zod";

/** Public card URL for a share token. `fallbackOrigin` (the request's own) applies when ORIGIN is unset. */
export function shareUrl(token: string, fallbackOrigin = ""): string {
  const origin = (process.env.ORIGIN || fallbackOrigin).replace(/\/$/, "");
  return `${origin}/s/${token}`;
}

// What the share API reads back from PocketBase; parsed, not cast.
export const shareRecord = z.object({
  id: z.string(),
  token: z.string(),
  include_highlights: z.boolean(),
  include_notes: z.boolean(),
});
export type ShareRecord = z.infer<typeof shareRecord>;

/** The share DTO the client receives. */
export function shareDto(share: ShareRecord, fallbackOrigin: string) {
  return {
    token: share.token,
    url: shareUrl(share.token, fallbackOrigin),
    include_highlights: share.include_highlights,
    include_notes: share.include_notes,
  };
}
