import { render, screen } from "@testing-library/svelte";
import type { Component } from "svelte";
import { expect, test } from "vitest";
import TagsDemo from "./TagsDemo.svelte";
import SearchDemo from "./SearchDemo.svelte";
import ExtensionDemo from "./ExtensionDemo.svelte";

// Everything the demo draws: the image's hidden content plus its bar.
function drawn(demo: Component) {
  const { container } = render(demo);
  const img = screen.getByRole("img");
  expect(img.getAttribute("aria-label")?.length).toBeGreaterThan(10);
  return (container.textContent ?? "").replace(/\s+/g, " ");
}

test("tags demo: tag physics, add to the Fluid dynamics collection", () => {
  const text = drawn(TagsDemo);
  for (const s of [
    "physics",
    "Add to collection",
    "Fluid dynamics",
    "Weekend reads",
    "cooking",
  ])
    expect(text).toContain(s);
});

test("search demo: a query with no shared words finds the passage", () => {
  const text = drawn(SearchDemo);
  for (const s of [
    "how do liquids flow",
    "describe the motion of viscous fluids.",
    "similar meaning",
  ])
    expect(text).toContain(s);
});

test("extension demo: save the Wikipedia page from the popup", () => {
  const text = drawn(ExtensionDemo);
  for (const s of [
    "en.wikipedia.org/wiki/Navier",
    "Save to readmepls",
    "Save page",
    "Saving…",
    "Saved to your library ✓",
  ])
    expect(text).toContain(s);
});
