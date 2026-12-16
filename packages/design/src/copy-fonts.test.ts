import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
// @ts-expect-error -- plain .mjs CLI, no type declarations
import { copyFonts } from "../bin/copy-fonts.mjs";

test("copyFonts copies every font into the destination", async () => {
  const dest = mkdtempSync(join(tmpdir(), "fonts-"));
  const names: string[] = await copyFonts(join(dest, "static/fonts"));
  expect(names).toContain("ronzino-regular.woff2");
  expect(names).toContain("ronzino-OFL.txt");
  expect(names).toContain("ibm-plex-mono-400.woff2");
  for (const n of names)
    expect(existsSync(join(dest, "static/fonts", n))).toBe(true);
});
