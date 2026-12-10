export type MarkedSegment = { text: string; hit: boolean };

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Split `text` into plain/hit segments for each whitespace-separated query
 *  term of 2+ chars (case-insensitive). Segments are rendered with {#each},
 *  never {@html}, so snippet text can't inject markup. */
export function markMatches(text: string, query: string): MarkedSegment[] {
  const terms = [...new Set(query.toLowerCase().split(/\s+/))].filter(
    (t) => t.length >= 2,
  );
  if (!terms.length || !text) return [{ text, hit: false }];
  // Longest first so "runtime" wins over a shorter overlapping term.
  terms.sort((a, b) => b.length - a.length);
  const re = new RegExp(`(${terms.map(escapeRegex).join("|")})`, "gi");
  const out: MarkedSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last)
      out.push({ text: text.slice(last, m.index), hit: false });
    out.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out;
}
