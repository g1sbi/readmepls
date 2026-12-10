import { z } from "zod";
import { canonicalizeUrl } from "../url/canonicalize.js";
import { deriveSourceHost } from "../source/site-host.js";

// Only these fields are ever read from the records; large/private fields
// (content_html, user, ...) are stripped by Zod and can't reach the DTO.
const articleRecord = z.object({
  url: z.string(),
});
const contentRecord = z.object({
  title: z.string().nullish(),
  site_name: z.string().nullish(),
  read_time: z.number().nullish(),
  excerpt: z.string().nullish(),
  hero_image: z.string().nullish(),
});
const highlightRecord = z.object({
  text: z.string(),
  note: z.string().nullish(),
  start_offset: z.number().nullish(),
});

export const shareCardSchema = z.object({
  title: z.string(),
  siteName: z.string(),
  sourceHost: z.string(),
  readTime: z.number().nullable(),
  excerpt: z.string().nullable(),
  heroImage: z.string().nullable(),
  originalUrl: z.string().nullable(),
  highlights: z.array(
    z.object({ text: z.string(), note: z.string().optional() }),
  ),
});
export type ShareCard = z.infer<typeof shareCardSchema>;

export interface BuildShareCardInput {
  article: unknown;
  content: unknown;
  highlights: unknown[];
  includeHighlights: boolean;
  includeNotes: boolean;
}

// The link is shown to strangers, so tracking params never leave with it.
function cleanOriginal(u: string): string | null {
  try {
    return httpOnly(canonicalizeUrl(u));
  } catch {
    return null;
  }
}

function httpOnly(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const p = new URL(u).protocol;
    return p === "http:" || p === "https:" ? u : null;
  } catch {
    return null;
  }
}

export function buildShareCard(input: BuildShareCardInput): ShareCard {
  const article = articleRecord.parse(input.article);
  const content = contentRecord.parse(input.content);
  const originalUrl = cleanOriginal(article.url);
  const sourceHost = deriveSourceHost(article.url) ?? "";

  const highlights = input.includeHighlights
    ? input.highlights
        .map((h) => highlightRecord.parse(h))
        .sort((a, b) => (a.start_offset ?? 0) - (b.start_offset ?? 0))
        .map((h) =>
          input.includeNotes && h.note
            ? { text: h.text, note: h.note }
            : { text: h.text },
        )
    : [];

  return shareCardSchema.parse({
    title: content.title || sourceHost,
    siteName: content.site_name || sourceHost,
    sourceHost,
    readTime: content.read_time ?? null,
    excerpt: content.excerpt ?? null,
    heroImage: httpOnly(content.hero_image),
    originalUrl,
    highlights,
  });
}

/** Link-preview description: cut at the last word boundary within max, "…" when cut. */
export function shareDescription(excerpt: string | null, max = 200): string {
  if (!excerpt) return "";
  const s = excerpt.trim();
  if (s.length <= max) return s;
  // Reserve one char for the ellipsis so the result never exceeds max.
  const head = s.slice(0, max);
  const ws = head.search(/\s\S*$/);
  const cut = ws > 0 ? head.slice(0, ws) : s.slice(0, max - 1);
  return cut.trimEnd() + "…";
}
