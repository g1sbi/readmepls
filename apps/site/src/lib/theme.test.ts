import { afterEach, expect, test, vi } from "vitest";
import { THEME_KEY, currentTheme, setTheme } from "./theme";

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  vi.restoreAllMocks();
});

test("currentTheme reads data-theme, defaulting to light", () => {
  expect(currentTheme()).toBe("light");
  document.documentElement.dataset.theme = "dark";
  expect(currentTheme()).toBe("dark");
});

test("setTheme applies the theme and remembers it", () => {
  setTheme("dark");
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
});

test("setTheme still applies the theme when storage is blocked", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(() => setTheme("dark")).not.toThrow();
  expect(document.documentElement.dataset.theme).toBe("dark");
});
