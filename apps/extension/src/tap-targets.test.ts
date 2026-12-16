import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// CLAUDE.md: tap targets ≥44px. Every interactive primitive in base.css must
// declare a min-height/height of at least 44px in its own rule.
const css = readFileSync(
  fileURLToPath(new URL("../styles/base.css", import.meta.url)),
  "utf8",
);

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  return m?.[1] ?? "";
}

describe("tap targets", () => {
  for (const selector of [".btn", ".icon-btn", ".link", ".field input"]) {
    it(`${selector} is at least 44px tall`, () => {
      const body = ruleBody(selector);
      const px = [...body.matchAll(/(?:min-)?height:\s*(\d+)px/g)].map((m) =>
        Number(m[1]),
      );
      expect(Math.max(0, ...px)).toBeGreaterThanOrEqual(44);
    });
  }
});
