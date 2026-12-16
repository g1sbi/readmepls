import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DESIGN = join(__dirname, "../../../../../packages/design");

// The document's own scrollbar can't be wrapped in ScrollArea, so the shared
// scrollbar.css themes it to match ScrollArea's thumb: thin, token-colored.
const app = readFileSync(join(DESIGN, "src/scrollbar.css"), "utf8");

function htmlRule(css: string): string {
  const m = css.match(/(^|\n)html\s*\{([^}]*)\}/);
  return m?.[2] ?? "";
}

describe("page scrollbar", () => {
  it("is thin and token-colored on the root element", () => {
    const rule = htmlRule(app);
    expect(rule).toMatch(/scrollbar-width:\s*thin/);
    const color = rule.match(/scrollbar-color:\s*([^;]+);/)?.[1] ?? "";
    expect(color).toContain("var(--color-text)");
    expect(color).toContain("transparent");
    expect(color).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
  });
});
