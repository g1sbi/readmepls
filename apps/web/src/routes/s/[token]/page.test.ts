import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import type { ShareCard } from "@readmepls/core";
import Page from "./+page.svelte";

const card: ShareCard = {
  title: "The quiet death of the hyperlink",
  siteName: "Example",
  sourceHost: "example.com",
  readTime: 8,
  excerpt: "Links used to be the web's connective tissue.",
  heroImage: null,
  originalUrl: "https://example.com/post",
  highlights: [{ text: "SECRET-HL-TEXT", note: "SECRET-NOTE" }],
};
const data = {
  card,
  ogImage: "https://app.test/og-default.png",
  ogUrl: "https://app.test/s/tok",
  description: "Links used to be the web's connective tissue.",
  selfHosted: false,
  // Layout data the page inherits; the public page ignores it.
  collections: [],
  tier: null,
};
const draw = (d: Partial<typeof data> = {}) =>
  render(Page, { props: { data: { ...data, ...d } } });
const meta = (k: string) =>
  document.head
    .querySelector(`meta[property="${k}"], meta[name="${k}"]`)
    ?.getAttribute("content");

describe("public share page", () => {
  it("renders top bar, card and highlights with notes", () => {
    draw();
    expect(screen.getByText("Shared with you")).toBeInTheDocument();
    // The wordmark splits the word across a text node and a span.
    expect(screen.getByRole("banner")).toHaveTextContent("readmepls");
    expect(
      screen.getByRole("heading", { name: card.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("SECRET-HL-TEXT")).toBeInTheDocument();
    expect(screen.getByText("SECRET-NOTE")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Read the original" }),
    ).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("hosted: shows the CTA to sign up", () => {
    draw();
    expect(screen.getByText("Enjoying this?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute(
      "href",
      "/login?mode=signup",
    );
  });

  it("self-hosted: shows the credit and no CTA", () => {
    draw({ selfHosted: true });
    expect(
      screen.getByRole("link", { name: "Shared with readmepls" }),
    ).toHaveAttribute("href", "https://readmepls.com");
    expect(screen.queryByText("Enjoying this?")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Sign up free" }),
    ).not.toBeInTheDocument();
  });

  it("emits every OG/Twitter tag and noindex", () => {
    draw();
    expect(meta("og:title")).toBe(card.title);
    expect(meta("og:description")).toBe(data.description);
    expect(meta("og:image")).toBe(data.ogImage);
    expect(meta("og:url")).toBe(data.ogUrl);
    expect(meta("og:type")).toBe("article");
    expect(meta("og:site_name")).toBe("readmepls");
    expect(meta("twitter:card")).toBe("summary_large_image");
    expect(meta("twitter:image")).toBe(data.ogImage);
    expect(meta("robots")).toBe("noindex");
  });

  it("never puts highlight text or notes in meta tags", () => {
    draw();
    const all = [...document.head.querySelectorAll("meta")]
      .map((m) => m.getAttribute("content"))
      .join("|");
    expect(all).not.toContain("SECRET-HL-TEXT");
    expect(all).not.toContain("SECRET-NOTE");
  });
});
