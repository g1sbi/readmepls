import { trimTrailingSlash } from "./capture-client.js";

export type InstanceCheck =
  | { ok: true; instanceUrl: string; pbUrl: string }
  | { ok: false; error: "invalid" | "unreachable" };

/** Validate a server URL and probe its /api/config for the PocketBase URL.
 *  The server allow-lists the extension origin (EXTENSION_ORIGINS), so this
 *  needs no host permission. */
export async function checkInstance(
  fetchFn: typeof fetch,
  raw: string,
): Promise<InstanceCheck> {
  const instanceUrl = trimTrailingSlash(raw.trim());
  try {
    const u = new URL(instanceUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error();
  } catch {
    return { ok: false, error: "invalid" };
  }
  try {
    const res = await fetchFn(`${instanceUrl}/api/config`);
    if (!res.ok) return { ok: false, error: "unreachable" };
    const { pbUrl } = (await res.json()) as { pbUrl?: unknown };
    if (typeof pbUrl !== "string" || !pbUrl) {
      return { ok: false, error: "unreachable" };
    }
    return { ok: true, instanceUrl, pbUrl };
  } catch {
    return { ok: false, error: "unreachable" };
  }
}

/** The shortcut that opens the popup, as Chrome reports it. */
export function shortcutLabel(
  commands: { name?: string; shortcut?: string }[],
): string {
  const c = commands.find((x) => x.name === "_execute_action");
  return c?.shortcut || "Not set";
}
