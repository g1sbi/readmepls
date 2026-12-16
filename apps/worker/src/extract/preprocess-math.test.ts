import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import { preprocessMath } from "./preprocess-math.js";

function run(html: string): string {
  const doc = new JSDOM(`<body>${html}</body>`).window.document;
  preprocessMath(doc);
  return doc.body.innerHTML;
}

describe("preprocessMath", () => {
  it("keeps one copy of a KaTeX formula: the MathML, without its LaTeX", () => {
    expect(
      run(
        '<p>a <span class="katex"><span class="katex-mathml"><math><semantics><mi>x</mi><annotation encoding="application/x-tex">\\vec{x}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span>x</span></span></span> b</p>',
      ),
    ).toBe("<p>a <math><semantics><mi>x</mi></semantics></math> b</p>");
  });

  it("prefers MediaWiki's hidden MathML over its fallback image", () => {
    expect(
      run(
        '<span class="mwe-math-element"><span class="mwe-math-mathml-inline mwe-math-mathml-a11y" style="display: none;"><math alttext="{\\displaystyle x}"><semantics><mi>x</mi><annotation encoding="application/x-tex">{\\displaystyle x}</annotation></semantics></math></span><img src="x.svg" class="mwe-math-fallback-image-inline" aria-hidden="true" alt="{\\displaystyle x}"></span>',
      ),
    ).toBe(
      '<math alttext="{\\displaystyle x}"><semantics><mi>x</mi></semantics></math>',
    );
  });

  it("uses the MathML MathJax renders for screen readers", () => {
    expect(
      run(
        '<mjx-container class="MathJax"><mjx-math aria-hidden="true"><mjx-mi></mjx-mi></mjx-math><mjx-assistive-mml><math><mi>x</mi></math></mjx-assistive-mml></mjx-container>',
      ),
    ).toBe("<math><mi>x</mi></math>");
  });

  it("turns MediaWiki's column classes into attributes, which outlive Readability", () => {
    expect(
      run(
        '<math class="mwe-math-element"><mtable><mtr><mtd class="mwe-math-columnalign-r"><mi>x</mi></mtd><mtd class="mwe-math-columnalign-l"><mi>y</mi></mtd></mtr></mtable></math>',
      ),
    ).toMatch(/<mtd [^>]*columnalign="right".*<mtd [^>]*columnalign="left"/);
  });

  it("keeps a formula that is only an image", () => {
    const html =
      '<span class="mwe-math-element"><img src="x.svg" alt="x"></span>';
    expect(run(html)).toBe(html);
  });
});
