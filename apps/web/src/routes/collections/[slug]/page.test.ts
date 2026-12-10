import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/svelte";
import { page as pageStore } from "$app/stores";
import type { Writable } from "svelte/store";

const { getFullList, deleteArticle, archiveArticle, loadTags } = vi.hoisted(
  () => ({
    getFullList: vi.fn(),
    deleteArticle: vi.fn(),
    archiveArticle: vi.fn(),
    loadTags: vi.fn(),
  }),
);
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    filter: (q: string) => q,
    collection: (name: string) =>
      name === "collections"
        ? {
            getFirstListItem: vi.fn(async () => ({
              id: "c1",
              name: "Rust reads",
            })),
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
});
