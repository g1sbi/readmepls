import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import type { ExtractResult } from "@readmepls/types";
import { sanitizeContentHtml } from "./sanitize.js";
import { buildToc } from "./toc.js";
import { preprocessHeadings } from "./preprocess-headings.js";
import { preprocessMath } from "./preprocess-math.js";
import { unwrapLayoutTables } from "./layout-tables.js";

const WORDS_PER_MIN = 220;

/** Pure: parse already-fetched HTML into a normalized article result. */
export function parseArticleHtml(url: string, html: string): ExtractResult {
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;
  const author =
    doc.querySelector('meta[name="author"]')?.getAttribute("content") ?? null;
  const siteName =
    doc
      .querySelector('meta[property="og:site_name"]')
      ?.getAttribute("content") ?? null;
  const lang = doc.documentElement.getAttribute("lang") || null;
  const hero =
    doc.querySelector('meta[property="og:image"]')?.getAttribute("content") ??
    null;
  const publishedAt =
    doc
      .querySelector('meta[property="article:published_time"]')
      ?.getAttribute("content") ??
    doc.querySelector('meta[name="date"]')?.getAttribute("content") ??
    doc.querySelector("time[datetime]")?.getAttribute("datetime") ??
    null;

  // Lift headings out of MediaWiki-style wrappers before Readability, which
  // would otherwise discard them (leaving the article with no chapters).
  preprocessHeadings(doc);
  preprocessMath(doc);
  const parsed = new Readability(doc).parse();

  if (!parsed || !parsed.textContent.trim()) {
    return {
      status: "failed",
      sourceType: "article",
      title: doc.title || url,
      author,
      siteName,
      lang,
      contentHtml: "",
      contentText: "",
      toc: [],
      excerpt: "",
      wordCount: 0,
      readTime: 0,
      heroImage: hero,
      publishedAt,
      failureReason: "no readable content",
    };
  }

  const text = parsed.textContent.trim();
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const { html: contentHtml, toc } = buildToc(
    unwrapLayoutTables(sanitizeContentHtml(parsed.content ?? "")),
  );
  return {
    status: "ok",
    sourceType: "article",
    title: parsed.title || doc.title || url,
    author: parsed.byline || author,
    siteName: parsed.siteName || siteName,
    lang: parsed.lang || lang,
    contentHtml,
    toc,
    contentText: text,
    excerpt: parsed.excerpt || text.slice(0, 280),
    wordCount,
    readTime: Math.max(1, Math.round(wordCount / WORDS_PER_MIN)),
    heroImage: hero,
    publishedAt,
    failureReason: null,
  };
}
