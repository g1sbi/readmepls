import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import { fetchReadingStats } from "@readmepls/core";

/** Intl is the list of zones that exist: it throws on any other name. */
function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export const GET: RequestHandler = async ({ url, locals }) => {
  if (!locals.userId) throw error(401, "unauthenticated");
  const timeZone = url.searchParams.get("tz") || "UTC";
  if (!isTimeZone(timeZone)) throw error(400, "unknown time zone");
  return json(await fetchReadingStats(locals.pb, new Date(), timeZone), {
    headers: { "cache-control": "private, no-store" },
  });
};
