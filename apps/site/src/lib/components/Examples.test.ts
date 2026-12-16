import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import Examples from "./Examples.svelte";
import { EXAMPLES, EXTENSION_URL } from "$lib/site";

test("one row per example, titles in order, with their copy", () => {
  render(Examples);
  const titles = screen
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);
  expect(titles).toEqual(EXAMPLES.map((e) => e.title));
  for (const e of EXAMPLES) expect(screen.getByText(e.body)).toBeTruthy();
});

test("the extension row links to the store", () => {
  render(Examples);
  expect(
    screen
      .getByRole("link", { name: "Get the extension →" })
      .getAttribute("href"),
  ).toBe(EXTENSION_URL);
});

test("the middle row flips sides and every row has its own demo", () => {
  const { container } = render(Examples);
  const rows = container.querySelectorAll(".ex");
  expect(rows).toHaveLength(3);
  expect(rows[1]?.classList.contains("ex-flip")).toBe(true);
  expect(rows[0]?.classList.contains("ex-flip")).toBe(false);
  expect(screen.getAllByRole("img")).toHaveLength(3);
});
