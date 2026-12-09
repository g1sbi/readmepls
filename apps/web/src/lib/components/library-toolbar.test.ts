import { render, fireEvent, screen } from "@testing-library/svelte";
import { describe, it, expect, vi } from "vitest";
import LibraryToolbar from "./LibraryToolbar.svelte";
import { LibraryParams } from "@readmepls/types";

const base = LibraryParams.parse({});

describe("LibraryToolbar", () => {
  it("shows the result count", () => {
    const { getByText } = render(LibraryToolbar, {
      params: base,
      total: 42,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(getByText("42 articles")).toBeTruthy();
  });

  it("renders sort as a menu trigger, not a native select", () => {
    const { container } = render(LibraryToolbar, {
      params: base,
      total: 0,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(container.querySelector("select")).toBeNull();
    expect(screen.getByRole("button", { name: /newest saved/i })).toBeTruthy();
  });

  it("names the sort trigger for what it does", () => {
    render(LibraryToolbar, {
      params: base,
      total: 0,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(
      screen.getByRole("button", { name: /^Sort: Newest saved$/ }),
    ).toBeTruthy();
  });

  it("the trigger shows the current sort's label", () => {
    render(LibraryToolbar, {
      params: { ...base, sort: "-read_time" },
      total: 0,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(screen.getByRole("button", { name: /longest/i })).toBeTruthy();
  });

  it("choosing Oldest saved emits the raw Sort value", async () => {
    const onSort = vi.fn();
    render(LibraryToolbar, {
      params: base,
      total: 0,
      onSort,
      onOpenFilters: () => {},
    });
    await fireEvent.click(
      screen.getByRole("button", { name: /newest saved/i }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitemradio", { name: "Oldest saved" }),
    );
    expect(onSort).toHaveBeenCalledWith("created");
  });

  it("lists the sentence-case sorts, with Relevance only when searching", async () => {
    const { unmount } = render(LibraryToolbar, {
      params: { ...base, q: "rust" },
      total: 0,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    await fireEvent.click(
      screen.getByRole("button", { name: /newest saved/i }),
    );
    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((i) => i.textContent?.trim())).toEqual([
      "Newest saved",
      "Oldest saved",
      "Recently published",
      "Longest",
      "Shortest",
      "Recently read",
      "Title A–Z",
      "Relevance",
    ]);
    unmount();
  });

  it("Filters shows the active filter count", () => {
    render(LibraryToolbar, {
      params: { ...base, read: ["unread"], tag: ["t1", "t2"], favsrc: true },
      total: 0,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(screen.getByRole("button", { name: /filters/i })).toHaveTextContent(
      "Filters 4",
    );
  });

  it("filters button opens the drawer", async () => {
    const onOpenFilters = vi.fn();
    render(LibraryToolbar, {
      params: base,
      total: 0,
      onSort: () => {},
      onOpenFilters,
    });
    await fireEvent.click(screen.getByRole("button", { name: /filters/i }));
    expect(onOpenFilters).toHaveBeenCalled();
  });

  it("no longer renders a text search input (search lives in the palette)", () => {
    render(LibraryToolbar, {
      params: base,
      total: 3,
      onSort: () => {},
      onOpenFilters: () => {},
    });
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/search/i)).not.toBeInTheDocument();
  });
});
