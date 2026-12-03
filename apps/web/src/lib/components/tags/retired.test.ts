import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

const srcRoot = resolve(import.meta.dirname, "../../..");

describe("retired tag UI", () => {
  it("nothing imports TagEditor", () => {
    const files = globSync("**/*.{svelte,ts}", { cwd: srcRoot });
    const self = "lib/components/tags/retired.test.ts";
    const offenders = files.filter(
      (f) =>
        f !== self &&
        /TagEditor/.test(readFileSync(resolve(srcRoot, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it('no Badge uses the retired "tag" variant', () => {
    const files = globSync("**/*.svelte", { cwd: srcRoot });
    const offenders = files.filter((f) =>
      /variant="tag"/.test(readFileSync(resolve(srcRoot, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
