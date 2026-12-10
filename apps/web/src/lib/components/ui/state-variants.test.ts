import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

const uiDir = import.meta.dirname;

// bits-ui emits `data-state="checked|unchecked"` and no bare `data-checked`
// attribute, so Tailwind's `data-checked:` / `data-unchecked:` variants never
// match and the control shows no state. `data-open:` / `data-closed:` have the
// same flaw but are tracked separately and deliberately not guarded here.
describe("ui/ state variants", () => {
  it("uses data-[state=...] rather than data-checked/data-unchecked", () => {
    const files = globSync("**/*.svelte", { cwd: uiDir });
    expect(files.length).toBeGreaterThan(5);
    const offenders = files.filter((f) =>
      /data-(un)?checked:/.test(readFileSync(resolve(uiDir, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
