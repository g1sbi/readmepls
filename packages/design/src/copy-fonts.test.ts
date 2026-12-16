import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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

test("the CLI copies fonts when run through a symlink (as pnpm's bin shim does)", () => {
  const dir = mkdtempSync(join(tmpdir(), "fonts-cli-"));
  const real = fileURLToPath(new URL("../bin/copy-fonts.mjs", import.meta.url));
  const link = join(dir, "copy-fonts.mjs");
  symlinkSync(real, link);
  execFileSync(process.execPath, [link, "out"], { cwd: dir });
  expect(existsSync(join(dir, "out", "ronzino-regular.woff2"))).toBe(true);
});
