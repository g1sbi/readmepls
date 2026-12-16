import * as esbuild from "esbuild";
import { execFileSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";

const DESIGN = "node_modules/@readmepls/design";

await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

// popup + options load as <script type="module">.
await esbuild.build({
  entryPoints: ["src/popup.ts", "src/options.ts"],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  outdir: "dist",
  sourcemap: true,
});

// Content scripts and the pre-paint theme script must be classic scripts.
await esbuild.build({
  entryPoints: ["src/content-marker.ts", "src/theme-boot.ts"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  outdir: "dist",
  sourcemap: true,
});

await cp("manifest.json", "dist/manifest.json");
await cp("icons", "dist/icons", { recursive: true });
await cp("src/popup.html", "dist/popup.html");
await cp("src/options.html", "dist/options.html");

// Marker comes from the shared design package; fonts.css points at /fonts/…,
// which resolves from the extension root.
for (const f of ["tokens.css", "fonts.css", "marker.css"]) {
  await cp(`${DESIGN}/src/${f}`, `dist/${f}`);
}
await cp("styles", "dist", { recursive: true });
execFileSync("node", [`${DESIGN}/bin/copy-fonts.mjs`, "dist/fonts"], {
  stdio: "inherit",
});

console.log("extension built → apps/extension/dist");
