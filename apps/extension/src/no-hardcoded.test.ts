import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Colors and fonts come from @readmepls/design tokens only, so a retone
// never has to touch the extension.
const root = fileURLToPath(new URL("..", import.meta.url));
const files = [
  ...readdirSync(join(root, "styles"))
    .filter((f) => f.endsWith(".css"))
    .map((f) => join("styles", f)),
  ...readdirSync(join(root, "src"))
    .filter((f) => f.endsWith(".html"))
    .map((f) => join("src", f)),
];

const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;
const FONT = /\b(?:Ronzino|Plex|Fredoka|Newsreader|system-ui)\b/;

describe("extension styles use tokens only", () => {
  it("finds files to check", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    it(`${file} has no hardcoded colors or font names`, () => {
      const offending = readFileSync(join(root, file), "utf8")
        .split("\n")
        .map((line, i) => ({ line, n: i + 1 }))
        .filter(({ line }) => !line.includes("allow-color"))
        .filter(({ line }) => COLOR.test(line) || FONT.test(line))
        .map(({ line, n }) => `${n}: ${line.trim()}`);
      expect(offending).toEqual([]);
    });
  }
});
