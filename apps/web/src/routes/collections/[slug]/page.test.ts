import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/svelte";
import { page as pageStore } from "$app/stores";
import type { Writable } from "svelte/store";

const {
  renameCollection,
  deleteCollection,
  getFullList,
  getCollection,
  deleteArticle,
  archiveArticle,
  loadTags,
} = vi.hoisted(() => ({
  renameCollection: vi.fn(),
  deleteCollection: vi.fn(),
  getFullList: vi.fn(),
  getCollection: vi.fn(),
  deleteArticle: vi.fn(),
  archiveArticle: vi.fn(),
  loadTags: vi.fn(),
}));
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    filter: (q: string, p?: { slug?: string }) => p?.slug ?? q,
    collection: (name: string) =>
      name === "collections"
        ? {
            getFirstListItem: getCollection,
          }
        : { getFullList },
  }),
}));
vi.mock("$lib/article/delete.js", () => ({ deleteArticle }));
vi.mock("$lib/article/card-actions.js", () => ({
  archiveArticle,
  unarchiveArticle: vi.fn(),
  addArticleToCollection: vi.fn(),
}));
vi.mock("$lib/tags/actions.js", () => ({ loadManualTagsByArticle: loadTags }));

vi.mock("$lib/collections/actions.js", () => ({
  renameCollection,
  deleteCollection,
}));

import { goto } from "$app/navigation";
import { ClientResponseError } from "pocketbase";
import Page from "./+page.svelte";

// The vitest alias swaps in a writable stub (src/__mocks__/app-stores.ts).
const page = pageStore as unknown as Writable<{
  params: Record<string, string>;
  data: Record<string, unknown>;
}>;

const row = (
  id: string,
  title: string,
  extract_status = "ok",
  status = "unread",
) => ({
  expand: {
    article: {
      id,
      url: `https://example.com/${id}`,
      status,
      expand: { content: { id: `c-${id}`, title, extract_status } },
    },
  },
});

describe("collection page", () => {
  beforeEach(() => {
    getFullList.mockReset().mockResolvedValue([]);
    getCollection
      .mockReset()
      .mockImplementation(async (slug: string) =>
        slug === "space"
          ? { id: "c2", name: "Space" }
          : { id: "c1", name: "Rust reads" },
      );
    deleteArticle.mockReset().mockResolvedValue(undefined);
    archiveArticle.mockReset().mockResolvedValue(undefined);
    loadTags.mockReset().mockResolvedValue({});
    page.update((p) => ({
      ...p,
      params: { slug: "rust" },
      data: { collections: [{ id: "c1", name: "Rust reads" }] },
    }));
  });

  it("titles the page with the collection's name in the page header", async () => {
    render(Page);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Rust reads" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save a link" }),
    ).toBeInTheDocument();
  });

  it("caps the column at the shared prose width token, not 65ch", async () => {
    const { container } = render(Page);
    await screen.findByRole("heading", { level: 1, name: "Rust reads" });
    const column = container.querySelector("div.mx-auto");
    expect(column).toHaveClass("max-w-(--width-prose)");
    expect(column).not.toHaveClass("max-w-prose");
  });

  it("goes back to Collections", async () => {
    render(Page);
    expect(
      await screen.findByRole("link", { name: "Collections" }),
    ).toHaveAttribute("href", "/collections");
  });

  it("expands the article's content source so cards show source names", async () => {
    render(Page);
    await waitFor(() => expect(getFullList).toHaveBeenCalled());
    expect(getFullList.mock.calls[0]?.[0]).toMatchObject({
      expand: "article.content.source",
    });
  });

  it("loads manual tags once for the collection's articles", async () => {
    getFullList.mockResolvedValue([row("a", "One"), row("b", "Two")]);
    render(Page);
    await screen.findByText("One");
    expect(loadTags).toHaveBeenCalledTimes(1);
    expect(loadTags).toHaveBeenCalledWith(expect.anything(), ["a", "b"]);
  });

  it("renders an article once when the collection holds it twice", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getFullList.mockResolvedValue([row("a", "Twice"), row("a", "Twice")]);
    render(Page);
    await screen.findByText("Twice");
    expect(screen.getAllByText("Twice")).toHaveLength(1);
    expect(loadTags).toHaveBeenCalledWith(expect.anything(), ["a"]);
    error.mockRestore();
  });

  it("offers the actions menu with Archive and Delete", async () => {
    getFullList.mockResolvedValue([row("a", "One")]);
    render(Page);
    await screen.findByText("One");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /Delete/ }),
    ).toBeInTheDocument();
  });

  it("removes a card after delete", async () => {
    getFullList
      .mockResolvedValueOnce([row("a", "Doomed")])
      .mockResolvedValue([]);
    render(Page);
    await screen.findByText("Doomed");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /Delete/ }),
    );
    await fireEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    await waitFor(() => expect(deleteArticle).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Doomed")).toBeNull());
  });

  it("keeps an archived article in the collection, marked archived", async () => {
    getFullList
      .mockResolvedValueOnce([row("a", "Shelved")])
      .mockResolvedValue([row("a", "Shelved", "ok", "archived")]);
    render(Page);
    await screen.findByText("Shelved");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    );
    await waitFor(() => expect(archiveArticle).toHaveBeenCalled());
    expect(await screen.findByText("Archived")).toBeInTheDocument();
    expect(screen.getByText("Shelved")).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: /unarchive/i }),
    ).toBeInTheDocument();
  });

  it("still renders cards when the tag load fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    loadTags.mockRejectedValue(new Error("tags down"));
    getFullList.mockResolvedValue([row("a", "Still here")]);
    render(Page);
    expect(await screen.findByText("Still here")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    error.mockRestore();
  });

  const goTo = (slug: string) =>
    page.update((p) => ({ ...p, params: { slug } }));

  it("shows a loading state, not an empty collection, until articles arrive", async () => {
    let arrive!: (rows: unknown[]) => void;
    getFullList.mockReturnValue(new Promise((r) => (arrive = r)));
    render(Page);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.queryByText(/No articles in this collection/)).toBeNull();
    arrive([]);
    expect(
      await screen.findByText(/No articles in this collection/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("names the page at once from the collections the shell already has", () => {
    page.update((p) => ({
      ...p,
      data: { collections: [{ id: "c1", name: "Rust reads", slug: "rust" }] },
    }));
    getCollection.mockReturnValue(new Promise(() => {}));
    render(Page);
    expect(
      screen.getByRole("heading", { level: 1, name: "Rust reads" }),
    ).toBeInTheDocument();
  });

  it("says so when the collection doesn't exist", async () => {
    getCollection.mockRejectedValue(new ClientResponseError({ status: 404 }));
    render(Page);
    expect(
      await screen.findByText("This collection doesn't exist."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Not found" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No articles in this collection/)).toBeNull();
  });

  it("offers a retry when loading fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getFullList
      .mockRejectedValueOnce(new ClientResponseError({ status: 500 }))
      .mockResolvedValue([row("a", "Recovered")]);
    render(Page);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load this collection.",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Recovered")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    error.mockRestore();
  });

  it("drops the old collection at once when the slug changes", async () => {
    getFullList.mockResolvedValueOnce([row("a", "Old article")]);
    render(Page);
    await screen.findByText("Old article");
    getFullList.mockReturnValue(new Promise(() => {}));
    goTo("space");
    await waitFor(() => expect(screen.queryByText("Old article")).toBeNull());
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("ignores a slow answer for the collection just left", async () => {
    let slow!: (rows: unknown[]) => void;
    getFullList
      .mockReturnValueOnce(new Promise((r) => (slow = r)))
      .mockResolvedValue([row("b", "Newer")]);
    render(Page);
    await waitFor(() => expect(getFullList).toHaveBeenCalledTimes(1));
    goTo("space");
    await screen.findByText("Newer");
    slow([row("a", "Stale")]);
    await Promise.resolve();
    expect(screen.queryByText("Stale")).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "Space" }),
    ).toBeInTheDocument();
  });

  it("keeps the list on screen when a refresh after an action fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getFullList
      .mockResolvedValueOnce([row("a", "Kept")])
      .mockRejectedValue(new ClientResponseError({ status: 500 }));
    render(Page);
    await screen.findByText("Kept");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    );
    await waitFor(() => expect(archiveArticle).toHaveBeenCalled());
    // First load, the menu's membership lookup, then the failing refresh.
    await waitFor(() => expect(getFullList).toHaveBeenCalledTimes(3));
    expect(screen.getByText("Kept")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    error.mockRestore();
  });

  const openActions = async (item: RegExp) => {
    await screen.findByRole("heading", { level: 1, name: "Rust reads" });
    await fireEvent.click(
      await screen.findByRole("button", { name: "Collection actions" }),
    );
    await fireEvent.click(await screen.findByRole("menuitem", { name: item }));
  };

  it("renames the collection and moves to its new address", async () => {
    vi.mocked(goto).mockClear();
    renameCollection.mockResolvedValue({ ok: true, slug: "rust-notes" });
    render(Page);
    await openActions(/Rename/);
    await fireEvent.input(await screen.findByLabelText("Name"), {
      target: { value: "Rust notes" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(renameCollection).toHaveBeenCalledWith(
      expect.anything(),
      "c1",
      "Rust notes",
    );
    await waitFor(() =>
      expect(goto).toHaveBeenCalledWith("/collections/rust-notes", {
        replaceState: true,
        invalidateAll: true,
      }),
    );
  });

  it("deletes the collection only after confirming, then leaves the page", async () => {
    vi.mocked(goto).mockClear();
    deleteCollection.mockReset().mockResolvedValue(undefined);
    render(Page);
    await openActions(/Delete/);
    expect(deleteCollection).not.toHaveBeenCalled();
    await fireEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(deleteCollection).toHaveBeenCalledWith(expect.anything(), "c1");
    await waitFor(() =>
      expect(goto).toHaveBeenCalledWith("/collections", {
        replaceState: true,
        invalidateAll: true,
      }),
    );
  });

  it("stays put and says so when the delete fails", async () => {
    vi.mocked(goto).mockClear();
    deleteCollection.mockReset().mockRejectedValue(new Error("500"));
    render(Page);
    await openActions(/Delete/);
    await fireEvent.click(
      await screen.findByRole("button", { name: "Delete" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't delete this collection. Try again.",
    );
    expect(goto).not.toHaveBeenCalled();
  });

  it("offers no collection actions when there is no collection", async () => {
    getCollection.mockRejectedValue(new ClientResponseError({ status: 404 }));
    render(Page);
    await screen.findByText("This collection doesn't exist.");
    expect(
      screen.queryByRole("button", { name: "Collection actions" }),
    ).toBeNull();
  });
});
