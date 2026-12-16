import { render } from "@testing-library/svelte";
import type { Component } from "svelte";
import { afterEach, expect, test } from "vitest";
import Landing from "./+page.svelte";
import Docs from "./docs/+page.svelte";
import Privacy from "./privacy/+page.svelte";

const data = { compose: "name: readmepls\n", envExample: "A=1\n" };
// Each page takes different props; the test only needs to render them.
const pages: [string, Component<Record<string, unknown>>, object][] = [
  ["landing", Landing as Component<Record<string, unknown>>, {}],
  ["docs", Docs as unknown as Component<Record<string, unknown>>, { data }],
  ["privacy", Privacy as Component<Record<string, unknown>>, {}],
];

afterEach(() => {
  document.head.innerHTML = "";
});

// Text a visitor reads as our copy: code samples and the quoted Wikipedia
// demos (proper names like Navier–Stokes) are not ours to restyle.
function copyText(container: HTMLElement): string {
  const clone = container.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("pre, code, .demo").forEach((n) => n.remove());
  return clone.textContent ?? "";
}

for (const [name, Page, props] of pages) {
  test(`${name}: headings are sentence case`, () => {
    const { container } = render(Page, { props });
    const heads = [...container.querySelectorAll("h1, h2, h3")].map(
      (h) => h.textContent?.trim() ?? "",
    );
    expect(heads.length).toBeGreaterThan(0);
    for (const h of heads) expect(h, h).toMatch(/^(?:[A-Z0-9]|readmepls)/);
  });

  test(`${name}: no em or en dashes in the copy`, () => {
    const { container } = render(Page, { props });
    expect(copyText(container)).not.toMatch(/[—–]/);
  });
}

test("docs: title, and step 7 is the API key anchor", () => {
  const { container } = render(Docs, { props: { data } });
  expect(document.title).toBe("readmepls · self-hosting");
  const step = container.querySelector("#api-key");
  expect(step?.querySelector("h2")?.textContent).toMatch(/^7\./);
});

test("privacy: title", () => {
  render(Privacy);
  expect(document.title).toBe("readmepls · privacy policy");
});
