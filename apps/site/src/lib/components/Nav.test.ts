import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import Nav from "./Nav.svelte";
import { APP_URL, GITHUB_URL } from "$lib/site";

const href = (name: string | RegExp) =>
  screen.getByRole("link", { name }).getAttribute("href");

test("wordmark links home", () => {
  render(Nav);
  expect(href(/readmepls/)).toBe("/");
});

test("links to self-hosting, GitHub and the app", () => {
  render(Nav);
  expect(href("Self-hosting")).toBe("/docs");
  expect(href("GitHub")).toBe(GITHUB_URL);
  expect(href("Open the app")).toBe(APP_URL);
});
