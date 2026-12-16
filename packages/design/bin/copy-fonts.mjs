#!/usr/bin/env node
// Copies the shared font files into an app's static folder so every app keeps
// serving them at /fonts/... (the URLs fonts.css and the preloads use).
import { realpathSync } from "node:fs";
import { copyFile, mkdir, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../fonts/", import.meta.url));

export async function copyFonts(dest) {
  const out = resolve(dest);
  await mkdir(out, { recursive: true });
  const names = await readdir(SRC);
  await Promise.all(
    names.map((n) => copyFile(resolve(SRC, n), resolve(out, n))),
  );
  return names;
}

// pnpm's bin shim runs this file through a node_modules symlink, so compare
// real paths when deciding whether we're the entrypoint.
const isMain =
  Boolean(process.argv[1]) &&
  realpathSync(process.argv[1]) ===
    realpathSync(fileURLToPath(import.meta.url));

if (isMain) {
  const dest = process.argv[2];
  if (!dest) {
    console.error("usage: readmepls-design-fonts <dest-dir>");
    process.exit(1);
  }
  await copyFonts(dest);
}
