import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import ReaderActionsMenu from "./ReaderActionsMenu.svelte";

const collections = [
  { id: "c1", name: "Recipes", slug: "recipes", count: 12 },
  { id: "c2", name: "Physics", slug: "physics", count: 3 },
];

const props = (over: Record<string, unknown> = {}) => ({
  collections,
  memberOf: new Set<string>(),
  originalUrl: "https://example.com/p",
  onAddToCollection: vi.fn(),
  onShare: vi.fn(),
  onArchive: vi.fn(),
  onDelete: vi.fn(),
  ...over,
});

const text = (el: Element) =>
  (el.textContent ?? "").replace(/\s+/g, " ").trim();

async function open() {
  await fireEvent.click(
    screen.getByRole("button", { name: "Article actions" }),
  );
  await waitFor(() =>
    expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(0),
  );
}

describe("ReaderActionsMenu", () => {
  it("changes the text width and stays open to compare", async () => {
    const onWidth = vi.fn();
    render(ReaderActionsMenu, props({ width: "standard", onWidth }));
    await open();
    expect(
      screen.getByRole("menuitemradio", { name: "Standard" }),
    ).toHaveAttribute("aria-checked", "true");
    // The same 44px target as the rows around it.
    expect(
      screen.getByRole("menuitemradio", { name: "Wide" }).className,
    ).toContain("min-h-11");
    await fireEvent.click(screen.getByRole("menuitemradio", { name: "Wide" }));
    expect(onWidth).toHaveBeenCalledWith("wide");
    expect(
      screen.getByRole("menuitemradio", { name: "Wide" }),
    ).toBeInTheDocument();
  });

  it("lists the collections, then open original, archive and delete", async () => {
    render(ReaderActionsMenu, props());
    await open();
    expect(screen.getAllByRole("menuitem").map(text)).toEqual([
      "Recipes 12",
      "Physics 3",
      "Share",
      "Open original",
      "Archive",
      "Delete",
    ]);
    expect(screen.getByText("Add to collection")).toBeInTheDocument();
  });

  it("adds the article to the collection that was picked", async () => {
    const onAddToCollection = vi.fn();
    render(ReaderActionsMenu, props({ onAddToCollection }));
    await open();
    await fireEvent.click(screen.getByRole("menuitem", { name: /Physics/ }));
    expect(onAddToCollection).toHaveBeenCalledWith("c2");
  });

  it("has no Share row when sharing isn't offered", async () => {
    render(ReaderActionsMenu, props({ onShare: undefined }));
    await open();
    expect(screen.queryByRole("menuitem", { name: "Share" })).toBeNull();
  });

  it("opens sharing from the Share row", async () => {
    const onShare = vi.fn();
    render(ReaderActionsMenu, props({ onShare }));
    await open();
    await fireEvent.click(screen.getByRole("menuitem", { name: "Share" }));
    expect(onShare).toHaveBeenCalled();
  });

  it("archives and deletes from their rows", async () => {
    const onArchive = vi.fn();
    const onDelete = vi.fn();
    render(ReaderActionsMenu, props({ onArchive, onDelete }));
    await open();
    await fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalled();
    await open();
    await fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("says so when there are no collections yet", async () => {
    render(ReaderActionsMenu, props({ collections: [] }));
    await open();
    expect(screen.getByText("No collections yet")).toBeInTheDocument();
  });

  it("drops open original when the article has no usable url", async () => {
    render(ReaderActionsMenu, props({ originalUrl: null }));
    await open();
    expect(
      screen.queryByRole("menuitem", { name: "Open original" }),
    ).toBeNull();
  });

  it("marks the collections the article is already in, and won't add it twice", async () => {
    const onAddToCollection = vi.fn();
    render(
      ReaderActionsMenu,
      props({ memberOf: new Set(["c1"]), onAddToCollection }),
    );
    await open();
    const recipes = screen.getByRole("menuitem", { name: /recipes/i });
    expect(recipes).toHaveTextContent("Already added");
    expect(recipes.querySelector("[data-member-check]")).not.toBeNull();
    await fireEvent.click(recipes);
    expect(onAddToCollection).not.toHaveBeenCalled();
  });

  it("adds to a collection the article isn't in", async () => {
    const onAddToCollection = vi.fn();
    render(
      ReaderActionsMenu,
      props({ memberOf: new Set(["c1"]), onAddToCollection }),
    );
    await open();
    const physics = screen.getByRole("menuitem", { name: /physics/i });
    expect(physics).not.toHaveTextContent("Already added");
    await fireEvent.click(physics);
    expect(onAddToCollection).toHaveBeenCalledWith("c2");
  });
});
