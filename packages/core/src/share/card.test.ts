import { describe, expect, it } from "vitest";
import { buildShareCard, shareDescription } from "./card.js";

const article = {
  url: "https://www.example.com/post",
  canonical_url: "https://www.example.com/post",
  is_private: false,
  user: "u1",
  content: "c1",
};
const content = {
  title: "A title",
  site_name: "Example",
  read_time: 7,
  excerpt: "An excerpt",
  hero_image: "https://img.example.com/h.png",
  extract_status: "ok",
  content_html: "<p>secret</p>",
  content_text: "secret",
  email: "a@b.c",
};
const hl = (text: string, start_offset: number, note = "") => ({
  text,
  note,
  start_offset,
  user: "u1",
});
const KEYS = [
  "excerpt",
  "heroImage",
  "highlights",
  "originalUrl",
  "readTime",
  "siteName",
  "sourceHost",
  "title",
];
const base = {
  article,
  content,
  highlights: [hl("second", 20, "n2"), hl("first", 5, "n1"), hl("nonote", 30)],
  includeHighlights: true,
  includeNotes: true,
};

describe("buildShareCard", () => {
  it("strips tracking params from the original link", () => {
    const c = buildShareCard({
      ...base,
      article: {
        ...article,
        url: "https://www.example.com/post?utm_source=x&mc_eid=abc&fbclid=y&id=7",
      },
    });
    expect(c.originalUrl).toBe("https://www.example.com/post?id=7");
  });

  it("has no original link for an unparseable url", () => {
    const c = buildShareCard({ ...base, article: { ...article, url: "nope" } });
    expect(c.originalUrl).toBeNull();
  });

  it("falls back to the source host when the title is missing or empty", () => {
    expect(
      buildShareCard({ ...base, content: { ...content, title: "" } }).title,
    ).toBe("example.com");
    expect(
      buildShareCard({ ...base, content: { ...content, title: null } }).title,
    ).toBe("example.com");
  });

  it("maps fields and sorts highlights by offset", () => {
    const c = buildShareCard(base);
    expect(c).toMatchObject({
      title: "A title",
      siteName: "Example",
      sourceHost: "example.com",
      readTime: 7,
      excerpt: "An excerpt",
      heroImage: "https://img.example.com/h.png",
      originalUrl: "https://www.example.com/post",
    });
    expect(c.highlights).toEqual([
      { text: "first", note: "n1" },
      { text: "second", note: "n2" },
      { text: "nonote" },
    ]);
  });
  it("omits notes when notes toggle is off", () => {
    const c = buildShareCard({ ...base, includeNotes: false });
    for (const h of c.highlights) expect("note" in h).toBe(false);
  });
  it("returns no highlights when highlights toggle is off", () => {
    expect(
      buildShareCard({ ...base, includeHighlights: false }).highlights,
    ).toEqual([]);
  });
  it("nulls non-http(s) urls", () => {
    const c = buildShareCard({
      ...base,
      article: {
        ...article,
        url: "javascript:alert(1)",
        canonical_url: "javascript:alert(1)",
      },
      content: { ...content, hero_image: "javascript:alert(1)" },
    });
    expect(c.heroImage).toBeNull();
    expect(c.originalUrl).toBeNull();
  });
  it("uses the article url, not the page-controlled canonical_url", () => {
    const c = buildShareCard({
      ...base,
      article: {
        ...article,
        url: "https://a.example/x",
        canonical_url: "https://evil.example/y",
      },
    });
    expect(c.originalUrl).toBe("https://a.example/x");
    const bad = buildShareCard({
      ...base,
      article: {
        ...article,
        url: "javascript:alert(1)",
        canonical_url: "https://evil.example/y",
      },
    });
    expect(bad.originalUrl).toBeNull();
  });
  it("falls back to host when site name missing", () => {
    const c = buildShareCard({
      ...base,
      content: { ...content, site_name: "" },
    });
    expect(c.siteName).toBe("example.com");
  });
  it("exposes exactly the DTO keys", () => {
    expect(Object.keys(buildShareCard(base)).sort()).toEqual(KEYS);
  });
});

describe("shareDescription", () => {
  it("returns empty for null", () => expect(shareDescription(null)).toBe(""));
  it("keeps short text as is", () =>
    expect(shareDescription("hello world")).toBe("hello world"));
  it("keeps text of exactly max", () => {
    const s = "a".repeat(200);
    expect(shareDescription(s)).toBe(s);
  });
  it("cuts at a word boundary and stays within max including the ellipsis", () => {
    const d = shareDescription("word ".repeat(60).trim());
    expect(d.endsWith("word…")).toBe(true);
    expect(d.length).toBeLessThanOrEqual(200);
  });
  it("treats newlines and tabs as word boundaries", () => {
    const d = shareDescription("word\n".repeat(30) + "word\t".repeat(30));
    expect(d.endsWith("word…")).toBe(true);
    expect(d.length).toBeLessThanOrEqual(200);
  });
  it("handles a space exactly at index max", () => {
    const d = shareDescription("a".repeat(200) + " tail");
    expect(d.length).toBeLessThanOrEqual(200);
    expect(d.endsWith("…")).toBe(true);
  });
  it("hard cuts a single long word within max", () => {
    expect(shareDescription("a".repeat(300))).toBe("a".repeat(199) + "…");
  });
});
