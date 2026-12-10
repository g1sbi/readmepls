import { describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
} from "@testing-library/svelte";
import CollectionsPanel from "./CollectionsPanel.svelte";

const cols = [{ id: "c1", name: "reading list", slug: "reading-list" }];

describe("CollectionsPanel", () => {
  it("renders each collection as a row linking to its page", () => {
    render(CollectionsPanel, {
      collections: cols,
      oncreate: vi.fn(),
      onrename: vi.fn(),
      ondelete: vi.fn(),
    });
    const link = screen.getByRole("link", { name: /reading list/i });
    expect(link).toHaveAttribute("href", "/collections/reading-list");
  });

  it("creates a collection through the expanding input", async () => {
    const oncreate = vi.fn();
    render(CollectionsPanel, {
      collections: cols,
      oncreate,
      onrename: vi.fn(),
      ondelete: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: /new collection/i }),
    );
    const input = screen.getByLabelText(/new collection name/i);
    await fireEvent.input(input, { target: { value: "later reads" } });
    await fireEvent.click(screen.getByRole("button", { name: /^create$/i }));
    expect(oncreate).toHaveBeenCalledWith("later reads");
  });

  it("renames a collection", async () => {
    const onrename = vi.fn();
    render(CollectionsPanel, {
      collections: cols,
      oncreate: vi.fn(),
      onrename,
      ondelete: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: /rename reading list/i }),
    );
    const input = screen.getByLabelText(/rename collection/i);
    await fireEvent.input(input, { target: { value: "to read" } });
    await fireEvent.click(screen.getByRole("button", { name: /^save$/i }));
    expect(onrename).toHaveBeenCalledWith("c1", "to read");
  });

  async function askToDelete() {
    const ondelete = vi.fn();
    render(CollectionsPanel, {
      collections: cols,
      oncreate: vi.fn(),
      onrename: vi.fn(),
      ondelete,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: /delete reading list/i }),
    );
    return { ondelete, dialog: await screen.findByRole("alertdialog") };
  }

  it("asks before deleting a collection", async () => {
    const { ondelete, dialog } = await askToDelete();
    expect(ondelete).not.toHaveBeenCalled();
    expect(
      within(dialog).getByText("Delete this collection?"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "“reading list” will be deleted. Its articles stay in your library.",
      ),
    ).toBeInTheDocument();
  });

  it("deletes the collection once confirmed", async () => {
    const { ondelete, dialog } = await askToDelete();
    await fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );
    expect(ondelete).toHaveBeenCalledTimes(1);
    expect(ondelete).toHaveBeenCalledWith("c1");
  });

  it("keeps the collection when cancelled", async () => {
    const { ondelete, dialog } = await askToDelete();
    await fireEvent.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );
    expect(ondelete).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("shows a duplicate-name error", () => {
    render(CollectionsPanel, {
      collections: cols,
      error: "A collection with that name already exists.",
      oncreate: vi.fn(),
      onrename: vi.fn(),
      ondelete: vi.fn(),
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/already exists/i);
  });

  it("uses sentence-case copy", () => {
    render(CollectionsPanel, {
      collections: cols,
      oncreate: vi.fn(),
      onrename: vi.fn(),
      ondelete: vi.fn(),
    });
    expect(
      screen.getByRole("heading", { name: "Manage collections" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "New collection" })).toBeTruthy();
  });

  it("row actions have a 44px hit area", () => {
    render(CollectionsPanel, {
      collections: cols,
      oncreate: vi.fn(),
      onrename: vi.fn(),
      ondelete: vi.fn(),
    });
    for (const name of [/rename reading list/i, /delete reading list/i])
      expect(screen.getByRole("button", { name }).className).toContain(
        "after:-inset-1",
      );
  });
});
