// Renderers that wrap one formula in several copies: a visual one, the MathML
// (often visually hidden, for screen readers) and sometimes a fallback image.
const FORMULA_WRAPPERS = ".katex, .mwe-math-element, mjx-container";

/** Prepare a parsed document so each formula reaches Readability once, as MathML.
 *
 *  KaTeX, MathJax and older MediaWiki hide the MathML and show another copy, so
 *  Readability keeps the wrong one, or both. This runs BEFORE Readability,
 *  mutating the document in place: it replaces each wrapper with its MathML and
 *  drops the LaTeX source, which would otherwise read as text. Pure DOM
 *  transform, no network; formulas without MathML are left as they are.
 */
export function preprocessMath(doc: Document): void {
  for (const source of doc.querySelectorAll("annotation, annotation-xml")) {
    source.remove();
  }
  for (const wrapper of doc.querySelectorAll(FORMULA_WRAPPERS)) {
    const math = wrapper.querySelector("math");
    if (math) wrapper.replaceWith(math);
  }
  // MediaWiki aligns equation columns with classes, which Readability strips.
  for (const [suffix, align] of [
    ["l", "left"],
    ["r", "right"],
  ] as const) {
    for (const cell of doc.querySelectorAll(
      `mtd.mwe-math-columnalign-${suffix}`,
    )) {
      cell.setAttribute("columnalign", align);
    }
  }
}
