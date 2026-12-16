import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import ReaderMoreSheet from "./ReaderMoreSheet.svelte";

const collections = [
  { id: "c1", name: "Recipes", slug: "recipes", count: 12 },
  { id: "c2", name: "Physics", slug: "physics", count: 3 },
];

const text = (el: Element) =>
  (el.textContent ?? "").replace(/\s+/g, " ").trim();

const props = (over: Record<string, unknown> = {}) => ({
  collections,
  memberOf: new Set<string>(),
  originalUrl: "https://example.com/p",
  tagNames: ["optics"],
  onOpenTags: vi.fn(),
  onAddToCollection: vi.fn(),
  onShare: vi.fn(),
  onArchive: vi.fn(),
  onDelete: vi.fn(),
  open: true,
  onClose: vi.fn(),
  ...over,
});

describe("ReaderMoreSheet", () => {
  // Phones always use the full width, so the choice only shows from 40rem up.
  it("offers the text width on tablets only", async () => {
    const onWidth = vi.fn();
    render(ReaderMoreSheet, props({ width: "standard", onWidth }));
    await fireEvent.click(await screen.findByRole("button", { name: "Wide" }));
    expect(onWidth).toHaveBeenCalledWith("wide");
    expect(
      screen
        .getByRole("group", { name: "Text width" })
        .closest(".max-sm\\:hidden"),
    ).not.toBeNull();
  });

  it("is titled More", async () => {
    render(ReaderMoreSheet, props());
    expect(await screen.findByText("More")).toBeInTheDocument();
  });

  it("leads with a Tags row showing the article's tags", async () => {
    render(ReaderMoreSheet, props());
    const row = await screen.findByTestId("tags-row");
    expect(row).toHaveTextContent("Tags");
    expect(row.textContent?.replace(/\s+/g, "")).toContain("#optics");
  });

  it("opens the tag picker from the Tags row", async () => {
    const onOpenTags = vi.fn();
    render(ReaderMoreSheet, props({ onOpenTags }));
    await fireEvent.click(await screen.findByTestId("tags-row"));
    expect(onOpenTags).toHaveBeenCalled();
  });

  it("invites adding tags when there are none", async () => {
    render(ReaderMoreSheet, props({ tagNames: [] }));
    expect(await screen.findByTestId("tags-row")).toHaveTextContent("Add tags");
  });

  it("keeps the menu's order: collections, share, open original, archive, delete", async () => {
    render(ReaderMoreSheet, props());
    const rows = await screen.findAllByTestId("more-row");
    expect(rows.map(text)).toEqual([
      "Recipes 12",
      "Physics 3",
      "Share",
      "Open original",
      "Archive",
      "Delete",
    ]);
  });

  it("adds the article to the collection that was tapped", async () => {
    const onAddToCollection = vi.fn();
    render(ReaderMoreSheet, props({ onAddToCollection }));
    await fireEvent.click(
      await screen.findByRole("button", { name: /Physics/ }),
    );
    expect(onAddToCollection).toHaveBeenCalledWith("c2");
  });

  it("drops open original when the article has no usable url", async () => {
    render(ReaderMoreSheet, props({ originalUrl: null }));
    const rows = await screen.findAllByTestId("more-row");
    expect(rows.map(text)).not.toContain("Open original");
  });

  it("has no Share row when sharing isn't offered", async () => {
    render(ReaderMoreSheet, props({ onShare: undefined }));
    await screen.findAllByTestId("more-row");
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
  });

  it("has a Share row that opens sharing", async () => {
    const onShare = vi.fn();
    render(ReaderMoreSheet, props({ onShare }));
    await fireEvent.click(await screen.findByRole("button", { name: "Share" }));
    expect(onShare).toHaveBeenCalled();
  });

  it("marks the collections the article is already in, and won't add it twice", async () => {
    const onAddToCollection = vi.fn();
    render(
      ReaderMoreSheet,
      props({ memberOf: new Set(["c1"]), onAddToCollection }),
    );
    const recipes = screen.getByRole("button", { name: /recipes/i });
    expect(recipes).toHaveTextContent("Already added");
    expect(recipes.querySelector("[data-member-check]")).not.toBeNull();
    await fireEvent.click(recipes);
    expect(onAddToCollection).not.toHaveBeenCalled();
    const physics = screen.getByRole("button", { name: /physics/i });
    expect(physics).not.toHaveTextContent("Already added");
    await fireEvent.click(physics);
    expect(onAddToCollection).toHaveBeenCalledWith("c2");
  });
});
