import { render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { expect, test } from "vitest";
import DemoPlayer from "./DemoPlayer.svelte";

const children = createRawSnippet(() => ({
  render: () => `<p>inner demo text</p>`,
}));

test("exposes the demo as one labelled image with hidden inner text", () => {
  render(DemoPlayer, { label: "A demo of something", children });
  const img = screen.getByRole("img", { name: "A demo of something" });
  const hidden = img.firstElementChild;
  expect(hidden?.getAttribute("aria-hidden")).toBe("true");
  expect(hidden?.textContent).toContain("inner demo text");
});

test("the Replay button sits outside the image", () => {
  render(DemoPlayer, { label: "A demo", children });
  const btn = screen.getByRole("button", { name: "↻ Replay" });
  expect(btn.getAttribute("type")).toBe("button");
  expect(btn.closest('[role="img"]')).toBeNull();
  expect(btn.closest(".demo")).not.toBeNull();
});
