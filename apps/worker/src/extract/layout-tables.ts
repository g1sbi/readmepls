import { JSDOM } from "jsdom";

/** Longer than any sensible data cell: this much text is prose. */
const PROSE_CELL_CHARS = 600;

function isLayoutTable(table: Element): boolean {
  if (table.querySelector("table,h1,h2,h3,h4,h5,h6")) return true;
  return [...table.querySelectorAll("td,th")].some(
    (cell) => (cell.textContent ?? "").trim().length > PROSE_CELL_CHARS,
  );
}

/** Some sites lay a whole page out in a table. The reader scrolls tables
 *  sideways, so prose left inside one is unreadable: replace each layout table
 *  with the contents of its cells. Takes and returns sanitized HTML. */
export function unwrapLayoutTables(html: string): string {
  if (!html.includes("<table")) return html;
  const doc = new JSDOM(`<body>${html}</body>`).window.document;
  // Document order visits an outer table before the ones inside it.
  for (const table of doc.querySelectorAll("table")) {
    if (!isLayoutTable(table)) continue;
    const blocks = [...table.querySelectorAll("caption,td,th")]
      .filter((cell) => cell.closest("table") === table)
      .map((cell) => {
        const block = doc.createElement("div");
        block.append(...cell.childNodes);
        return block;
      });
    table.replaceWith(...blocks);
  }
  return doc.body.innerHTML;
}
