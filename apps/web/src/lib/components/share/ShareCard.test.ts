import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import type { ShareCard as Card } from "@readmepls/core";
import ShareCard from "./ShareCard.svelte";

const base: Card = {
  title: "The quiet death of the hyperlink",
  siteName: "Example",
  sourceHost: "example.com",
  readTime: 8,
  excerpt: "Links used to be the web's connective tissue.",
  heroImage: "https://example.com/h.png",
  originalUrl: "https://example.com/post",
  highlights: [
    { text: "Every link we stop making.", note: "So true." },
    { text: "It lost its habits." },
  ],
};
const draw = (c: Partial<Card> = {}, compact = false) =>
  render(ShareCard, { props: { card: { ...base, ...c }, compact } });

describe("ShareCard", () => {
  it("renders title, source, read time, excerpt and highlights with notes", () => {
    draw();
    expect(
      screen.getByRole("heading", { name: base.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Example · 8 min read", { selector: ".source" }),
    ).toBeInTheDocument();
    expect(screen.getByText(base.excerpt!)).toBeInTheDocument();
    expect(screen.getByText("Highlights")).toBeInTheDocument();
    expect(screen.getByText("Every link we stop making.").tagName).toBe("MARK");
    expect(screen.getByText("So true.")).toBeInTheDocument();
  });

  it("shows the site name, which falls back to the host when there is none", () => {
    const { unmount } = draw({ readTime: null });
    expect(screen.getByText("Example", { selector: ".source" })).toBeTruthy();
    unmount();
    draw({ siteName: "example.com", readTime: null });
    expect(
      screen.getByText("example.com", { selector: ".source" }),
    ).toBeTruthy();
  });

  it("omits the hero when there is no image", () => {
    const { container } = draw({ heroImage: null });
    expect(container.querySelector("img")).toBeNull();
  });

  it("omits the excerpt line when there is no excerpt", () => {
    const { container } = draw({ excerpt: null });
    expect(container.querySelector("[data-excerpt]")).toBeNull();
  });

  it("omits the highlights block when there are none", () => {
    draw({ highlights: [] });
    expect(screen.queryByText("Highlights")).not.toBeInTheDocument();
  });

  it("renders highlight HTML as text, never markup", () => {
    const { container } = draw({
      highlights: [{ text: "<img src=x onerror=alert(1)>", note: "<b>n</b>" }],
    });
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      base.heroImage,
    );
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(container.querySelector("b")).toBeNull();
    expect(
      screen.getByText("<img src=x onerror=alert(1)>"),
    ).toBeInTheDocument();
  });

  it("links to the original safely, and omits the link when null", () => {
    const { unmount } = draw();
    const a = screen.getByRole("link", { name: "Read the original" });
    expect(a).toHaveAttribute("href", base.originalUrl);
    expect(a).toHaveAttribute("rel", "noopener noreferrer");
    unmount();
    draw({ originalUrl: null });
    expect(
      screen.queryByRole("link", { name: "Read the original" }),
    ).not.toBeInTheDocument();
  });

  it("compact preview uses h2 and a non-interactive Read the original", () => {
    draw({}, true);
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    expect(
      screen.getByRole("heading", { level: 2, name: base.title }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Read the original" }),
    ).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("full card keeps its h1", () => {
    draw();
    expect(
      screen.getByRole("heading", { level: 1, name: base.title }),
    ).toBeInTheDocument();
  });

  it("marks compact sizing for the modal preview", () => {
    const { container } = draw({}, true);
    expect(container.querySelector("[data-compact]")).not.toBeNull();
  });
});
