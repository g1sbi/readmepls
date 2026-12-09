import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/svelte";

// Home page constructs a PocketBase client and subscribes on mount; stub it so
// the component renders without touching the network.
const { getList, subscribe, deleteArticle, archiveArticle, loadTags } =
  vi.hoisted(() => ({
    getList: vi.fn(),
    subscribe: vi.fn(),
    deleteArticle: vi.fn(),
    archiveArticle: vi.fn(),
    loadTags: vi.fn(),
  }));
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    filter: (q: string, p: Record<string, string> = {}) =>
      q.replace(/\{:(\w+)\}/g, (_, k) => JSON.stringify(p[k])),
    collection: () => ({
      getList,
      subscribe,
    }),
  }),
}));
vi.mock("$lib/article/delete.js", () => ({ deleteArticle }));
vi.mock("$lib/article/card-actions.js", () => ({
  archiveArticle,
  unarchiveArticle: vi.fn(),
  addArticleToCollection: vi.fn(),
}));
vi.mock("$lib/tags/actions.js", () => ({ loadManualTagsByArticle: loadTags }));

import { captureSaved } from "$lib/capture/saved.svelte.js";
import { page as pageStore } from "$app/stores";
import type { Writable } from "svelte/store";
import Page from "./+page.svelte";

const page = pageStore as unknown as Writable<{
  data: Record<string, unknown>;
}>;

describe("home page hero", () => {
  // PageHeader's capture sheet reads a MediaQuery, which needs matchMedia.
  beforeEach(() => {
    getList.mockReset().mockResolvedValue({ items: [] });
    deleteArticle.mockReset().mockResolvedValue(undefined);
    archiveArticle.mockReset().mockResolvedValue(undefined);
    loadTags.mockReset().mockResolvedValue({});
    page.update((p) => ({
      ...p,
      data: { collections: [{ id: "c1", name: "Read later" }] },
    }));
    subscribe.mockReset().mockResolvedValue(() => {});
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("titles the page Home and keeps a screen-reader tagline heading", () => {
    render(Page);
    expect(
      screen.getByRole("heading", { level: 1, name: "Home" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /save any link/i }),
    ).toBeInTheDocument();
  });

  it("renders the inline capture field and the header's capture button", () => {
    render(Page);
    expect(
      screen.getByRole("textbox", { name: "Save a link" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save a link" }),
    ).toBeInTheDocument();
  });

  it("places the greeting above the capture field", () => {
    const { container } = render(Page);
    const greeting = container.querySelector(".greeting");
    const field = screen.getByRole("textbox", { name: "Save a link" });
    expect(greeting).not.toBeNull();
    expect(
      greeting!.compareDocumentPosition(field) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("renders quick-action chips linking to library and collections", () => {
    render(Page);
    expect(
      screen.getByRole("link", { name: /browse library/i }),
    ).toHaveAttribute("href", "/library");
    expect(
      screen.getByRole("link", { name: /your collections/i }),
    ).toHaveAttribute("href", "/collections");
  });

  it("expands the content's source so cards show source names", async () => {
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalled());
    expect(getList.mock.calls[0]?.[2]).toMatchObject({
      expand: "content.source",
    });
    await waitFor(() => expect(subscribe).toHaveBeenCalled());
    expect(subscribe.mock.calls[0]?.[2]).toMatchObject({
      expand: "content.source",
    });
  });

  it("refetches the list after a link is saved", async () => {
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalledTimes(1));
    captureSaved.notify();
    await waitFor(() => expect(getList).toHaveBeenCalledTimes(2));
  });

  it("keeps the newest result when two loads resolve out of order", async () => {
    const card = (id: string, title: string) => ({
      id,
      url: `https://example.com/${id}`,
      status: "unread",
      expand: {
        content: { id: `c-${id}`, title, extract_status: "ok" },
      },
    });
    let resolveStale!: (v: unknown) => void;
    getList
      .mockReturnValueOnce(
        new Promise((r) => {
          resolveStale = r;
        }),
      )
      .mockResolvedValueOnce({ items: [card("b", "fresh article")] });
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalledTimes(1));
    captureSaved.notify();
    expect(await screen.findByText("fresh article")).toBeInTheDocument();
    // The first (older) request lands last; it must not clobber the list.
    resolveStale({ items: [card("a", "stale article")] });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("stale article")).toBeNull();
    expect(screen.getByText("fresh article")).toBeInTheDocument();
  });

  it("logs a failed refetch instead of leaving it unhandled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalledTimes(1));
    const boom = new Error("offline");
    getList.mockRejectedValueOnce(boom);
    captureSaved.notify();
    await waitFor(() => expect(error).toHaveBeenCalledWith(boom));
    error.mockRestore();
  });

  it("still subscribes after a failed first load, and recovers on the next event", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("offline");
    getList.mockRejectedValueOnce(boom).mockResolvedValueOnce({
      items: [
        {
          id: "a",
          url: "https://example.com/a",
          status: "unread",
          expand: {
            content: { id: "c-a", title: "back online", extract_status: "ok" },
          },
        },
      ],
    });
    render(Page);
    await waitFor(() => expect(error).toHaveBeenCalledWith(boom));
    await waitFor(() => expect(subscribe).toHaveBeenCalled());
    // A realtime event re-runs the load.
    const onEvent = subscribe.mock.calls[0]![1] as () => void;
    onEvent();
    expect(await screen.findByText("back online")).toBeInTheDocument();
    error.mockRestore();
  });
});

describe("home page cards", () => {
  const item = (id: string, title: string, extract_status = "ok") => ({
    id,
    url: `https://example.com/${id}`,
    status: "unread",
    expand: { content: { id: `c-${id}`, title, extract_status } },
  });
  beforeEach(() => {
    getList.mockReset();
    subscribe.mockReset().mockResolvedValue(() => {});
    deleteArticle.mockReset().mockResolvedValue(undefined);
    archiveArticle.mockReset().mockResolvedValue(undefined);
    loadTags.mockReset().mockResolvedValue({});
    page.update((p) => ({
      ...p,
      data: { collections: [{ id: "c1", name: "Read later" }] },
    }));
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("uses sentence-case section headings", async () => {
    getList.mockResolvedValue({
      items: [item("a", "Pending one", "pending"), item("b", "Done one")],
    });
    render(Page);
    expect(
      await screen.findByRole("heading", { name: "Working on it" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recently saved" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /See all in your library/ }),
    ).toBeInTheDocument();
  });

  it("excludes archived articles from the home load", async () => {
    getList.mockResolvedValue({ items: [] });
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalled());
    const opts = getList.mock.calls[0]![2] as { filter?: string };
    expect(opts.filter).toContain('status != "archived"');
  });

  it("loads manual tags once per list fetch", async () => {
    getList.mockResolvedValue({ items: [item("a", "One"), item("b", "Two")] });
    render(Page);
    await screen.findByText("One");
    expect(loadTags).toHaveBeenCalledTimes(1);
    expect(loadTags).toHaveBeenCalledWith(expect.anything(), ["a", "b"]);
  });

  it("lists the layout's collections in the card menu", async () => {
    getList.mockResolvedValue({ items: [item("a", "One")] });
    render(Page);
    await screen.findByText("One");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: /Read later/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /^Archive$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /Delete/ }),
    ).toBeInTheDocument();
  });

  it("removes a card after delete by refetching", async () => {
    getList
      .mockResolvedValueOnce({ items: [item("a", "Doomed")] })
      .mockResolvedValue({ items: [] });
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

  it("removes a card after archive", async () => {
    getList
      .mockResolvedValueOnce({ items: [item("a", "Shelved")] })
      .mockResolvedValue({ items: [] });
    render(Page);
    await screen.findByText("Shelved");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    );
    await waitFor(() => expect(archiveArticle).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Shelved")).toBeNull());
  });

  it("shows an inline message when an action fails", async () => {
    getList.mockResolvedValue({ items: [item("a", "Stubborn")] });
    archiveArticle.mockRejectedValue(new Error("nope"));
    render(Page);
    await screen.findByText("Stubborn");
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't archive that. Try again.",
    );
  });

  it("offers Retry on failed cards", async () => {
    getList.mockResolvedValue({ items: [item("a", "Broken", "failed")] });
    render(Page);
    expect(
      await screen.findByRole("button", { name: /retry/i }),
    ).toBeInTheDocument();
  });

  it("still renders cards when the tag load fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    loadTags.mockRejectedValue(new Error("tags down"));
    getList.mockResolvedValue({ items: [item("a", "Still here")] });
    render(Page);
    expect(await screen.findByText("Still here")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    error.mockRestore();
  });

  it("renders the see-all link with the marker underline", async () => {
    getList.mockResolvedValue({ items: [item("a", "One")] });
    render(Page);
    const link = await screen.findByRole("link", {
      name: /See all in your library/,
    });
    expect(link).toHaveAttribute("href", "/library");
    expect(link.className).toContain("decoration-marker");
  });
});
