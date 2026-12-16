import { describe, it, expect } from "vitest";
import { unwrapLayoutTables } from "./layout-tables.js";

describe("unwrapLayoutTables", () => {
  it("leaves a data table alone", () => {
    const html =
      "<p>a</p><table><tbody><tr><th>Planet</th><td>Mars</td></tr></tbody></table>";
    expect(unwrapLayoutTables(html)).toBe(html);
  });

  it("frees an essay laid out in table cells", () => {
    const essay = `<p>${"Long prose. ".repeat(60)}</p>`;
    const out = unwrapLayoutTables(
      `<table><tbody><tr><td>menu</td><td>${essay}${essay}</td></tr></tbody></table>`,
    );
    expect(out).not.toMatch(/<\/?(table|tbody|tr|td)/);
    expect(out).toContain(essay + essay);
    expect(out).toContain("menu");
  });

  it("frees a table that holds another table, keeping the inner data table", () => {
    const inner = "<table><tbody><tr><td>1</td><td>2</td></tr></tbody></table>";
    expect(
      unwrapLayoutTables(
        `<table><tbody><tr><td>${inner}</td><td>x</td></tr></tbody></table>`,
      ),
    ).toBe(`<div>${inner}</div><div>x</div>`);
  });

  it("frees a table that holds section headings", () => {
    expect(
      unwrapLayoutTables(
        "<table><tbody><tr><td><h2>Part</h2><p>t</p></td><td>y</td></tr></tbody></table>",
      ),
    ).toBe("<div><h2>Part</h2><p>t</p></div><div>y</div>");
  });
});
