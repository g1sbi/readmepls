import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

// Guard: width media queries use the shared Tailwind breakpoints only
// (sm 40rem / md 48rem / lg 64rem). Capability queries (hover, pointer,
// prefers-reduced-motion) have no width and are ignored.

const srcRoot = resolve(import.meta.dirname, "..");
const ALLOWED_FILES = new Set([
  "lib/styles/tokens.css",
  "lib/styles/shadcn-bridge.css",
]);
const ALLOWED_REM = new Set([40, 48, 64]);

describe("shared breakpoints", () => {
  it("every width @media uses 40/48/64rem", () => {
    const files = globSync("**/*.{svelte,css}", { cwd: srcRoot })
      .map((f) => f.split("\\").join("/"))
      .filter((f) => !ALLOWED_FILES.has(f));
    const offenders: string[] = [];
    for (const f of files) {
      const text = readFileSync(resolve(srcRoot, f), "utf8");
      for (const m of text.matchAll(/@media([^{\]"'`;]*)/g)) {
        const cond = m[1] ?? "";
        for (const v of cond.matchAll(/(\d*\.?\d+)\s*(px|rem|em)\b/g)) {
          const ok = v[2] === "rem" && ALLOWED_REM.has(Number(v[1]));
          if (!ok) offenders.push(`${f}: @media${cond.trimEnd()}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
