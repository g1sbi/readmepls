import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import Footer from "./Footer.svelte";
import { FOOTER_LINE, GITHUB_URL } from "$lib/site";

const href = (name: string) =>
  screen.getByRole("link", { name }).getAttribute("href");

test("shows the footer line", () => {
  render(Footer);
  expect(screen.getByText(FOOTER_LINE, { exact: false })).toBeTruthy();
});

test("links GitHub, self-hosting and privacy", () => {
  render(Footer);
  expect(href("GitHub")).toBe(GITHUB_URL);
  expect(href("Self-hosting")).toBe("/docs");
  expect(href("Privacy")).toBe("/privacy");
});
