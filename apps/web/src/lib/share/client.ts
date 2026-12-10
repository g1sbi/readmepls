import { z } from "zod";

// What the share API returns; parsed so a bad body can't reach the dialog.
const Share = z.object({
  token: z.string(),
  url: z.string(),
  include_highlights: z.boolean(),
  include_notes: z.boolean(),
});
export type Share = z.infer<typeof Share>;

export type ShareResult =
  | { ok: true; share: Share }
  | { ok: false; message: string };
export type StopResult = { ok: true } | { ok: false; message: string };

type Fetch = typeof fetch;

const PRIVATE = "Private articles can't be shared.";
const NOT_YET = "This article can't be shared yet.";
const GENERIC = "Couldn't update the share. Try again.";

async function send(
  f: Fetch,
  url: string,
  method: string,
  body?: unknown,
): Promise<ShareResult> {
  try {
    const res = await f(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 409) {
      // Only the two known server messages are shown; anything else is the
      // private-article default.
      const body = await res.json().catch(() => null);
      const msg = (body as { error?: unknown } | null)?.error;
      return { ok: false, message: msg === NOT_YET ? NOT_YET : PRIVATE };
    }
    if (!res.ok) return { ok: false, message: GENERIC };
    const parsed = Share.safeParse(await res.json().catch(() => null));
    return parsed.success
      ? { ok: true, share: parsed.data }
      : { ok: false, message: GENERIC };
  } catch {
    return { ok: false, message: GENERIC };
  }
}

export const createShare = (f: Fetch, articleId: string) =>
  send(f, "/api/share", "POST", { articleId });

export const updateShare = (
  f: Fetch,
  token: string,
  patch: { include_highlights?: boolean; include_notes?: boolean },
) => send(f, `/api/share/${encodeURIComponent(token)}`, "PATCH", patch);

export async function stopShare(f: Fetch, token: string): Promise<StopResult> {
  try {
    const res = await f(`/api/share/${encodeURIComponent(token)}`, {
      method: "DELETE",
    });
    return res.ok ? { ok: true } : { ok: false, message: GENERIC };
  } catch {
    return { ok: false, message: GENERIC };
  }
}
