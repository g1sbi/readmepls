import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import HeroDemo from "./HeroDemo.svelte";
import { CC_BY_SA_URL, WIKI_ARTICLE_URL } from "$lib/site";

test("is one image describing the sequence", () => {
  render(HeroDemo);
  const img = screen.getByRole("img");
  const label = img.getAttribute("aria-label") ?? "";
  expect(label).toMatch(/article opens/i);
  expect(label).toMatch(/highlight/i);
  expect(label).toMatch(/note/i);
});

test("quotes the Wikipedia article and types the note", () => {
  render(HeroDemo);
  const text = (screen.getByRole("img").textContent ?? "").replace(/\s+/g, " ");
  expect(text).toContain(
    "The Navier–Stokes equations mathematically express momentum balance for Newtonian fluids and make use of the conservation of mass.",
  );
  expect(text).toContain("Revisit before the fluids exam.");
  expect(text).toContain("en.wikipedia.org");
});

test("credits Wikipedia under CC BY-SA outside the image", () => {
  const { container } = render(HeroDemo);
  const credit = container.querySelector(".demo-credit");
  expect(credit?.textContent?.replace(/\s+/g, " ").trim()).toBe(
    "Text from Wikipedia, CC BY-SA 4.0",
  );
  expect(credit?.closest('[role="img"]')).toBeNull();
  const hrefs = [...(credit?.querySelectorAll("a") ?? [])].map((a) =>
    a.getAttribute("href"),
  );
  expect(hrefs).toEqual([WIKI_ARTICLE_URL, CC_BY_SA_URL]);
});
