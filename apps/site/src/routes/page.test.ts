import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import Page from "./+page.svelte";
import { EXAMPLES, FOOTER_LINE, LINK_CARDS, PRO_STRIP } from "$lib/site";

test("landing page mounts every section in order", () => {
  const { container } = render(Page);
  expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  for (const e of EXAMPLES) expect(screen.getByText(e.title)).toBeTruthy();
  const cardTitles = [...container.querySelectorAll(".card .title")].map(
    (n) => n.textContent,
  );
  expect(cardTitles).toEqual(LINK_CARDS.map((c) => c.title));
  expect(screen.getByText(PRO_STRIP.badge)).toBeTruthy();
  expect(screen.getByText(FOOTER_LINE, { exact: false })).toBeTruthy();
  const order = [".hero", ".examples", ".cards", ".pro", "footer"].map((s) =>
    container.querySelector(s),
  );
  for (let i = 1; i < order.length; i++)
    expect(
      order[i - 1]!.compareDocumentPosition(order[i]!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
});

test("landing copy never says AI and has no dashes outside quoted demos", () => {
  const { container } = render(Page);
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".demo").forEach((n) => n.remove());
  expect(copy.textContent).not.toMatch(/\bAI\b/);
  expect(copy.textContent).not.toMatch(/[—–]/);
});
