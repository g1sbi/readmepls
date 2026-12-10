import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import type { SourceFacet } from "@readmepls/core";

// SourceFilter builds favicon URLs from a PocketBase client at init.
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({ baseURL: "http://pb.test", files: { getURL: () => "" } }),
}));

import SourceFilter from "./SourceFilter.svelte";

const facet = (
  id: string,
  host: string,
  name: string | null = null,
): SourceFacet => ({ id, host, name, favicon: "", count: 1, favorite: false });

// Nine sources: one more than the find box's threshold.
const many = [
  facet("s1", "example.com", "Example"),
  facet("s2", "exacto.dev"),
  facet("s3", "blog.rust-lang.org", "Rust blog"),
  facet("s4", "news.ycombinator.com", "Hacker News"),
  facet("s5", "arstechnica.com", "Ars Technica"),
  facet("s6", "theverge.com"),
  facet("s7", "lwn.net", "LWN"),
  facet("s8", "quantamagazine.org", "Quanta"),
  facet("s9", "nautil.us", "Nautilus"),
];

function draw(facets: SourceFacet[], selected = new Set<string>()) {
  return render(SourceFilter, {
    facets,
    selected,
    onToggle: vi.fn(),
    onToggleFavorite: vi.fn(),
  });
}
const find = () => screen.queryByRole("searchbox", { name: "Find a source" });
const chip = (label: string) =>
  screen.queryByRole("button", { name: new RegExp(`^${label}`) });

describe("SourceFilter find box", () => {
  it("appears only past eight sources", () => {
    const { unmount } = draw(many.slice(0, 8));
    expect(find()).toBeNull();
    unmount();
    draw(many);
    expect(find()).toBeInTheDocument();
  });

  it("filters by name or host, ignoring case", async () => {
    draw(many);
    await fireEvent.input(find()!, { target: { value: "EXA" } });
    expect(chip("Example")).toBeInTheDocument();
    expect(chip("exacto.dev")).toBeInTheDocument();
    expect(chip("Rust blog")).toBeNull();
    await fireEvent.input(find()!, { target: { value: "lwn.net" } });
    expect(chip("LWN")).toBeInTheDocument();
    expect(chip("Example")).toBeNull();
  });

  it("says when nothing matches and keeps All", async () => {
    draw(many);
    await fireEvent.input(find()!, { target: { value: "zzz" } });
    expect(screen.getByText("No sources match.")).toBeInTheDocument();
    expect(chip("All")).toBeInTheDocument();
  });

  it("leaves a hidden source selected", async () => {
    const selected = new Set(["s1"]);
    draw(many, selected);
    await fireEvent.input(find()!, { target: { value: "rust" } });
    expect(chip("Example")).toBeNull();
    expect(selected.has("s1")).toBe(true);
    expect(chip("All")).toHaveAttribute("aria-pressed", "false");
  });
});
