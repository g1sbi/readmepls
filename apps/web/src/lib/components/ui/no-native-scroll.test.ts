import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

// Guard: scrollable regions use the shared ScrollArea ($lib/components/ui/
// scroll-area), never the browser's default scrollbar, which sits outside
// rounded surfaces and ignores the theme. The page's own scrollbar is themed
// globally in app.css.

const srcRoot = resolve(import.meta.dirname, "../../..");

const NATIVE_SCROLL =
  /\boverflow(-[xy])?-(auto|scroll)\b|overflow(-[xy])?:\s*(auto|scroll)/;

// A deliberately invisible scrollbar (e.g. the 56px chapter rail) isn't a
// default one. Only the real CSS counts: no utility class stands in for it.
const HIDDEN = /scrollbar-width:\s*none/;

describe("no native scrollbars", () => {
  it("scrollable regions go through ScrollArea", () => {
    const offenders = globSync("**/*.svelte", { cwd: srcRoot })
      .map((f) => f.split("\\").join("/"))
      .filter((f) => !f.startsWith("lib/components/ui/scroll-area/"))
      .filter((f) => {
        const src = readFileSync(resolve(srcRoot, f), "utf8");
        return NATIVE_SCROLL.test(src) && !HIDDEN.test(src);
      });
    expect(offenders).toEqual([]);
  });
});
