import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

const uiDir = import.meta.dirname;

// bits-ui emits `data-state="checked|unchecked|open|closed"` and no bare
// `data-checked` / `data-open` attributes, so Tailwind's `data-checked:` or
// `data-open:` variants never match: the control shows no state and overlays
// open and close without their animation.
describe("ui/ state variants", () => {
  it("uses data-[state=...] rather than bare state attributes", () => {
    const files = globSync("**/*.svelte", { cwd: uiDir });
    expect(files.length).toBeGreaterThan(5);
    const offenders = files.filter((f) =>
      /data-((un)?checked|open|closed):/.test(
        readFileSync(resolve(uiDir, f), "utf8"),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
