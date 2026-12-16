import { render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { expect, test } from "vitest";
import Layout from "./+layout.svelte";
import { FOOTER_LINE } from "$lib/site";

test("every page gets the nav and the footer", () => {
  const children = createRawSnippet(() => ({ render: () => "<p>page</p>" }));
  render(Layout, { children });
  expect(screen.getByRole("link", { name: "readmepls" })).toBeTruthy();
  expect(screen.getByText(FOOTER_LINE, { exact: false })).toBeTruthy();
});
