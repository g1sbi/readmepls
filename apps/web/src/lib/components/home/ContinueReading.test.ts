import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/svelte";

vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({ files: { getUrl: () => "" } }),
}));

import ContinueReading from "./ContinueReading.svelte";
import type { ArticleRecord } from "$lib/article/record.js";

const mk = (id: string, title: string, progress: number) =>
  ({
    id,
    url: `https://example.com/${id}`,
    status: "unread",
    progress,
    expand: {
      content: {
        id: `c-${id}`,
        title,
        canonical_url: `https://example.com/${id}`,
        extract_status: "ok",
      },
    },
  }) as unknown as ArticleRecord;

const now = new Date(2026, 11, 10, 9);

describe("ContinueReading", () => {
  it("shows a tile with progress rows", () => {
    render(ContinueReading, {
      data: {
        articles: [
          mk("a", "How to Do Great Work", 0.62),
          mk("b", "Navier", 0.3),
        ],
        total: 5,
      },
      now,
    });
    expect(screen.getByText("Continue reading")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("62%")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "How to Do Great Work" }),
    ).toHaveAttribute("href", "/read/a");
    expect(screen.getByRole("link", { name: "Open library" })).toHaveAttribute(
      "href",
      "/library",
    );
  });

  it("makes the whole row the link, not just the title text", () => {
    render(ContinueReading, {
      data: { articles: [mk("a", "How to Do Great Work", 0.62)], total: 1 },
      now,
    });
    const link = screen.getByRole("link", { name: "How to Do Great Work" });
    // The anchor's ::after covers its row, so the favicon, bar and percentage
    // tap through to the article (a 48px target instead of one text line).
    expect(link).toHaveClass("row-link");
    expect(link.closest(".row")).not.toBeNull();
  });

  it("falls back to the URL for an untitled row", () => {
    render(ContinueReading, {
      data: { articles: [mk("a", "", 0.4)], total: 1 },
      now,
    });
    expect(
      screen.getByRole("link", { name: "https://example.com/a" }),
    ).toHaveAttribute("href", "/read/a");
  });
});
