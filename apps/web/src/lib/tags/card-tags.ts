import { slugify } from "@readmepls/core";

/** Tag names for an article card: the user's own tags first, then AI tags
 *  (Pro only), deduped by slug so the first spelling wins. Uncapped; the
 *  card's TagLine decides how many to show. */
export function cardTags(
  manual: string[],
  ai: string[],
  isPro: boolean,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of isPro ? [...manual, ...ai] : manual) {
    const slug = slugify(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push(name.trim());
  }
  return out;
}
