import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/svelte";

vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({ files: { getUrl: () => "" } }),
}));

import HomeSpotlight from "./HomeSpotlight.svelte";
import type { ArticleRecord } from "$lib/article/record.js";

const article = {
  id: "a1",
  url: "https://danluu.com/look-stupid",
  status: "unread",
  progress: 0,
  created: "2026-10-27 08:00:00.000Z",
  expand: {
    content: {
      id: "c1",
      title: "Willingness to look stupid",
      canonical_url: "https://danluu.com/look-stupid",
      read_time: 14,
      extract_status: "ok",
    },
  },
} as unknown as ArticleRecord;

describe("HomeSpotlight", () => {
  it("renders the pick with its why line, source and reader link", () => {
    render(HomeSpotlight, { data: article, now: new Date(2026, 10, 10, 9) });
    expect(screen.getByText("Picked for today")).toBeInTheDocument();
    expect(screen.getByText("14 min read")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Willingness to look stupid" }),
    ).toHaveAttribute("href", "/read/a1");
    expect(
      screen.getByText("Saved 2 weeks ago, never opened."),
    ).toBeInTheDocument();
    expect(screen.getByText("danluu.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start reading/ })).toHaveAttribute(
      "href",
      "/read/a1",
    );
  });

  it("has no marker swipe on the title", () => {
    const { container } = render(HomeSpotlight, {
      data: article,
      now: new Date(2026, 10, 10, 9),
    });
    expect(container.querySelector(".marker-inverse")).toBeNull();
    expect(container.querySelector("h2 .marker, a.marker, .marker")).toBeNull();
  });

  it("falls back to the URL when the article has no title", () => {
    const untitled = {
      ...article,
      expand: { content: { ...article.expand!.content!, title: "" } },
    } as unknown as ArticleRecord;
    render(HomeSpotlight, { data: untitled, now: new Date(2026, 10, 10, 9) });
    expect(
      screen.getByRole("link", { name: "https://danluu.com/look-stupid" }),
    ).toHaveAttribute("href", "/read/a1");
  });
});
