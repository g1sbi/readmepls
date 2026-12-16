import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync(resolve(__dirname, "demo.css"), "utf8");
const nav = readFileSync(resolve(__dirname, "../Nav.svelte"), "utf8");

function rule(src: string, selector: string): string {
  const i = src.indexOf(`${selector} {`);
  expect(i, selector).toBeGreaterThan(-1);
  return src.slice(i, src.indexOf("}", i));
}

test("demos are armed from first paint when the boot script allows motion", () => {
  // Avoids painting the last frame, then snapping to frame 0 on hydration.
  const armed = rule(css, ':root[data-demos="armed"] .demo *');
  expect(armed).toMatch(/animation-delay:\s*0s/);
});

test("Replay is a 44px tap target", () => {
  expect(rule(css, ".demo-replay")).toMatch(/min-height:\s*44px/);
});

test("Replay hides with opacity, not visibility, so it keeps keyboard focus", () => {
  const kf = css.slice(css.indexOf("@keyframes demo-replay"));
  const block = kf.slice(0, kf.indexOf("@keyframes", 10));
  expect(block).not.toMatch(/visibility/);
  expect(block).toMatch(/opacity/);
});

test("the nav's Open the app button is a 44px tap target", () => {
  expect(rule(nav, ".links .btn")).toMatch(/min-height:\s*44px/);
});

test("the theme toggle is a 44px tap target", () => {
  const toggle = readFileSync(
    resolve(__dirname, "../ThemeToggle.svelte"),
    "utf8",
  );
  expect(rule(toggle, ".toggle")).toMatch(/min-width:\s*44px/);
  expect(rule(toggle, ".toggle")).toMatch(/min-height:\s*44px/);
});
