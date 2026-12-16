import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const html = readFileSync(resolve(__dirname, "app.html"), "utf8");

test("title and description use the new copy", () => {
  expect(html).toContain(
    "<title>readmepls · save it now, actually read it later</title>",
  );
  expect(html).toContain(
    'content="readmepls turns links into clean pages you can read, highlight and search. Free to use, or host it yourself."',
  );
});

test("a boot script sets data-theme from the system setting before paint", () => {
  const boot = html.match(/<script data-theme-boot>([\s\S]*?)<\/script>/)?.[1];
  expect(boot).toBeDefined();
  expect(boot).toContain('matchMedia("(prefers-color-scheme: dark)")');
  expect(boot).toContain("document.documentElement.dataset.theme");
  expect(boot).toMatch(/try\s*{/);
});

test("the two above-the-fold Ronzino faces are preloaded", () => {
  expect(html).toMatch(
    /rel="preload"[^>]*fonts\/ronzino-regular\.woff2|fonts\/ronzino-regular\.woff2[^>]*/,
  );
  expect(html).toContain("/fonts/ronzino-regular.woff2");
  expect(html).toContain("/fonts/ronzino-medium.woff2");
});

test("the boot script arms demos only when motion is allowed and IntersectionObserver exists", () => {
  const boot =
    html.match(/<script data-theme-boot>([\s\S]*?)<\/script>/)?.[1] ?? "";
  expect(boot).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
  expect(boot).toContain('"IntersectionObserver" in window');
  expect(boot).toContain('dataset.demos = "armed"');
});

test("the boot script prefers the remembered theme over the system setting", () => {
  const boot =
    html.match(/<script data-theme-boot>([\s\S]*?)<\/script>/)?.[1] ?? "";
  expect(boot).toContain('localStorage.getItem("theme")');
  expect(boot.indexOf('localStorage.getItem("theme")')).toBeLessThan(
    boot.indexOf("prefers-color-scheme"),
  );
});
