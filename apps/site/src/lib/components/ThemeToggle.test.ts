import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, expect, test } from "vitest";
import ThemeToggle from "./ThemeToggle.svelte";

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

test("names the theme it switches to and flips on click", async () => {
  document.documentElement.dataset.theme = "light";
  render(ThemeToggle);
  const btn = screen.getByRole("button", { name: "Switch to dark theme" });
  await fireEvent.click(btn);
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(btn.getAttribute("aria-label")).toBe("Switch to light theme");
  await fireEvent.click(btn);
  expect(document.documentElement.dataset.theme).toBe("light");
});
