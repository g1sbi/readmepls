import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// jsdom doesn't lay out grids, so pin the approved Library values at the source.
describe("CardGrid", () => {
  const src = readFileSync(
    resolve(import.meta.dirname, "CardGrid.svelte"),
    "utf8",
  );
  it("uses a 280px minimum column and the 12px space token for the gap", () => {
    expect(src).toContain("minmax(min(280px, 100%), 1fr)");
    expect(src).toContain("gap: var(--space-3)");
    expect(src).not.toMatch(/gap:\s*\d/);
  });

  // A direct Card child (home, collections) is itself the grid item. Forcing
  // display:grid on it replaces its flex column, so `self-start` children such
  // as the failed card's Retry pill stretch to the full card width.
  it("does not override display on a Card that is a direct grid child", () => {
    expect(src).toMatch(/\.grid > :global\(:not\(\[data-slot="card"\]\)\)/);
    expect(src).not.toMatch(/\.grid > :global\(\*\)/);
  });
});
