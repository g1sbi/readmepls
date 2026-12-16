// Renders assets/icon.html to icons/icon-{16,32,48,128}.png with the real
// Ronzino and the design tokens. Run: pnpm --filter @readmepls/extension icons
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { serve } from "./serve.mjs";

await import("../build.mjs"); // dist/ holds tokens.css, fonts.css, fonts/
await mkdir("icons", { recursive: true });

const server = await serve("dist", "assets");
const browser = await chromium.launch();
try {
  for (const size of [16, 32, 48, 128]) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    });
    await page.goto(`${server.origin}/assets/icon.html?size=${size}`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".tile").screenshot({
      path: `icons/icon-${size}.png`,
      omitBackground: true,
    });
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log("icons → apps/extension/icons");
