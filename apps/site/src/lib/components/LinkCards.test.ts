import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import LinkCards from "./LinkCards.svelte";
import { APP_URL } from "$lib/site";

test("two whole-card links: the app (ink) and the guide (marker)", () => {
  render(LinkCards);
  const app = screen.getByRole("link", {
    name: /readmepls\.com.*Open the app/,
  });
  const guide = screen.getByRole("link", {
    name: /Self-hosting guide.*Host it yourself/,
  });
  expect(app.getAttribute("href")).toBe(APP_URL);
  expect(guide.getAttribute("href")).toBe("/docs");
  expect(app.classList.contains("card-ink")).toBe(true);
  expect(guide.classList.contains("card-marker")).toBe(true);
});
