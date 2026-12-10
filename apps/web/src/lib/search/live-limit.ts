/**
 * How many articles live search returns. Shared by the server (which caps
 * the preview here) and the palette (whose count is then only a floor).
 */
export const LIVE_ARTICLE_LIMIT = 8;

/** The palette's "See all" label for a preview of `n` article hits. */
export function seeAllLabel(n: number): string {
  if (n <= 0) return "See all results";
  return `See all ${n}${n >= LIVE_ARTICLE_LIMIT ? "+" : ""} results`;
}
