import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import Hero from "./Hero.svelte";
import { APP_URL, HERO } from "$lib/site";

test("headline is the owner's wording with the phrase marker-swiped", () => {
  const { container } = render(Hero);
  const h1 = screen.getByRole("heading", { level: 1 });
  expect(h1.textContent).toBe(HERO.before + HERO.highlight + HERO.after);
  const swipe = h1.querySelector(".marker-swipe");
  expect(swipe?.textContent).toBe(HERO.highlight);
  expect(container.querySelector(".reel")).toBeNull();
});

test("sub line is the approved copy", () => {
  render(Hero);
  expect(screen.getByText(HERO.sub)).toBeTruthy();
});

test("buttons open the app and the self-hosting guide", () => {
  render(Hero);
  expect(
    screen.getByRole("link", { name: "Open the app" }).getAttribute("href"),
  ).toBe(APP_URL);
  expect(
    screen
      .getByRole("link", { name: "Self-hosting guide" })
      .getAttribute("href"),
  ).toBe("/docs");
});

test("hero includes the reader demo", () => {
  render(Hero);
  expect(screen.getByRole("img", { name: /highlight/i })).toBeTruthy();
});
