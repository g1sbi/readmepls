// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { resolveTheme, applyTheme } from "./theme.js";

function fakeMql(matches: boolean) {
  let listener: ((e: { matches: boolean }) => void) | undefined;
  return {
    matches,
    addEventListener: (_: "change", fn: (e: { matches: boolean }) => void) => {
      listener = fn;
    },
    fire(next: boolean) {
      this.matches = next;
      listener?.({ matches: next });
    },
  };
}

describe("resolveTheme", () => {
  it("maps the system preference to a data-theme value", () => {
    expect(resolveTheme(true)).toBe("dark");
    expect(resolveTheme(false)).toBe("light");
  });
});

describe("applyTheme", () => {
  it("stamps data-theme and follows system changes", () => {
    const mql = fakeMql(true);
    applyTheme(document, mql as unknown as MediaQueryList);
    expect(document.documentElement.dataset.theme).toBe("dark");
    mql.fire(false);
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
