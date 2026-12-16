import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

// Repo rule: components reference tokens, never a literal colour or font.
const src = resolve(__dirname, "../..");
const files = globSync("**/*.{svelte,css}", { cwd: src });

// Only style content: a .css file, or a .svelte file's <style> block.
function styles(file: string, text: string): string {
  if (file.endsWith(".css")) return text;
  return [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((m) => m[1])
    .join("\n");
}

test("site styles use tokens, not colour literals or font names", () => {
  expect(files.length).toBeGreaterThan(5);
  const offenders: string[] = [];
  for (const f of files) {
    const text = readFileSync(resolve(src, f), "utf8");
    if (/#[0-9a-f]{3,8}\b/i.test(styles(f, text)))
      offenders.push(`${f}: hex colour`);
    if (/\b(?:rgba?|hsla?)\(\s*\d/.test(text))
      offenders.push(`${f}: rgb/hsl literal`);
    if (/Ronzino|Fredoka|Plex/.test(text)) offenders.push(`${f}: font name`);
    if (/font-family:(?!\s*var\()/.test(styles(f, text)))
      offenders.push(`${f}: font-family without a token`);
  }
  expect(offenders).toEqual([]);
});

test("text on yellow uses the on-marker token so it stays dark in dark mode", () => {
  for (const f of [
    "lib/components/LinkCards.svelte",
    "lib/components/ComingSoon.svelte",
  ]) {
    expect(readFileSync(resolve(src, f), "utf8")).toContain(
      "var(--color-text-on-marker)",
    );
  }
});
