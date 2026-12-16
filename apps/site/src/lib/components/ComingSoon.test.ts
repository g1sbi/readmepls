import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import ComingSoon from "./ComingSoon.svelte";
import { PRO_STRIP } from "$lib/site";

test("renders the Pro badge and what Pro does", () => {
  render(ComingSoon);
  expect(screen.getByText(PRO_STRIP.badge)).toBeTruthy();
  expect(screen.getByText(PRO_STRIP.body)).toBeTruthy();
});

test("links the bring-your-own-key line to the docs step, then the provider line", () => {
  const { container } = render(ComingSoon);
  const link = screen.getByRole("link", { name: PRO_STRIP.byok });
  expect(link.getAttribute("href")).toBe("/docs#api-key");
  expect(link.parentElement?.textContent).toContain(PRO_STRIP.providers);
  expect(container.textContent).not.toMatch(/\bAI\b/);
});
