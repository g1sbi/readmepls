import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { parseArticleHtml } from "./parse-article.js";

// #22: equations, tables and footnotes have to survive the whole pipeline
// (Readability, then the sanitizer), not just the sanitizer on its own.
const html = readFileSync(
  fileURLToPath(new URL("./fixtures/wikipedia-math.html", import.meta.url)),
  "utf8",
);
const result = parseArticleHtml(
  "https://en.wikipedia.org/wiki/Example_equations",
  html,
);
const body = new JSDOM(`<body>${result.contentHtml}</body>`).window.document
  .body;

describe("parseArticleHtml — equations, tables and footnotes", () => {
  it("keeps a display equation as a fraction, not run-on text", () => {
    const frac = body.querySelector('math[display="block"] mfrac');
    expect([...(frac?.children ?? [])].map((c) => c.textContent)).toEqual([
      "Du",
      "Dt",
    ]);
  });

  it("keeps the table's rows and header cells", () => {
    expect(body.querySelectorAll("table tr")).toHaveLength(3);
    expect(body.querySelectorAll("table th[scope=col]")).toHaveLength(2);
  });

  it("links the footnote marker to its note and back", () => {
    for (const a of body.querySelectorAll('sup a, li a[href^="#"]')) {
      const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
      expect(body.querySelector(`[id="${id}"]`), id).not.toBeNull();
    }
    expect(body.querySelectorAll("sup a")).toHaveLength(1);
  });

  it("stores no LaTeX or layout table from a page that has them", () => {
    const prose = `<p>${"Plain prose about the formula, long enough to read. ".repeat(12)}</p>`;
    const res = parseArticleHtml(
      "https://example.com/post",
      `<html><body><article><h1>T</h1><table><tr><td>${prose}<p>So <span class="katex"><span class="katex-mathml"><math><semantics><mi>x</mi><annotation encoding="application/x-tex">\\vec{x}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true">x</span></span> holds.</p></td><td>${prose}</td></tr></table></article></body></html>`,
    );
    expect(res.contentHtml).toContain("<math>");
    expect(res.contentHtml).not.toContain("<table");
    expect(res.contentHtml + res.contentText).not.toContain("\\vec");
  });
});
