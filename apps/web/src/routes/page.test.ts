import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/svelte";

// Home page constructs a PocketBase client and subscribes on mount; stub it so
// the component renders without touching the network.
const {
  getList,
  subscribe,
  deleteArticle,
  archiveArticle,
  loadTags,
  statsLoad,
  pickLoad,
  contLoad,
} = vi.hoisted(() => ({
  getList: vi.fn(),
  subscribe: vi.fn(),
  deleteArticle: vi.fn(),
  archiveArticle: vi.fn(),
  loadTags: vi.fn(),
  statsLoad: vi.fn(),
  pickLoad: vi.fn(),
  contLoad: vi.fn(),
}));
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    filter: (q: string, p: Record<string, string> = {}) =>
      q.replace(/\{:(\w+)\}/g, (_, k) => JSON.stringify(p[k])),
    collection: () => ({
      getList,
      subscribe,
    }),
    files: { getUrl: () => "" },
  }),
}));
// Home's stats and modules load through their own seams: the loaders are
// unit-tested in lib/home; here they are spies, rendered by the real
// components.
vi.mock("$lib/home/load.js", () => ({ loadHomeStats: statsLoad }));
vi.mock("$lib/home/registry.js", async () => {
  const HomeSpotlight = (
    await import("$lib/components/home/HomeSpotlight.svelte")
  ).default;
  const ContinueReading = (
    await import("$lib/components/home/ContinueReading.svelte")
  ).default;
  return {
    HOME_MODULES: [
      { id: "pick", slot: "feature", load: pickLoad, component: HomeSpotlight },
      {
        id: "continue",
        slot: "side",
        load: contLoad,
        component: ContinueReading,
      },
    ],
  };
});

const ZERO_STATS = { inProgress: 0, savedTotal: 0, newSinceYesterday: 0 };
function resetHomeLoaders() {
  statsLoad.mockReset().mockResolvedValue(ZERO_STATS);
  pickLoad.mockReset().mockResolvedValue(null);
  contLoad.mockReset().mockResolvedValue(null);
}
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
    resetHomeLoaders();
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("titles the page Home", () => {
    render(Page);
    expect(
      screen.getByRole("heading", { level: 1, name: "Home" }),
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
    const greeting = container.querySelector(".hello");
    const field = screen.getByRole("textbox", { name: "Save a link" });
    expect(greeting).not.toBeNull();
    expect(
      greeting!.compareDocumentPosition(field) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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
    resetHomeLoaders();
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
      await screen.findByRole("heading", { name: "Working on it 1" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recently saved" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "See all in library" }),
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
      name: "See all in library",
    });
    expect(link).toHaveAttribute("href", "/library");
    expect(link.className).toContain("decoration-marker");
  });
});

describe("home page modules", () => {
  const pick = {
    id: "p1",
    url: "https://danluu.com/look-stupid",
    status: "unread",
    progress: 0,
    created: "2026-11-01 08:00:00.000Z",
    expand: {
      content: {
        id: "c-p1",
        title: "Willingness to look stupid",
        canonical_url: "https://danluu.com/look-stupid",
        extract_status: "ok",
      },
    },
  };
  const cont = {
    articles: [
      {
        id: "r1",
        url: "https://example.com/r1",
        status: "unread",
        progress: 0.62,
        expand: {
          content: {
            id: "c-r1",
            title: "How to do great work",
            canonical_url: "https://example.com/r1",
            extract_status: "ok",
          },
        },
      },
    ],
    total: 1,
  };
  beforeEach(() => {
    getList.mockReset().mockResolvedValue({ items: [] });
    subscribe.mockReset().mockResolvedValue(() => {});
    resetHomeLoaders();
    loadTags.mockReset().mockResolvedValue({});
    page.update((p) => ({ ...p, data: { collections: [] } }));
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("greets, shows stats, the pick and Continue reading", async () => {
    statsLoad.mockResolvedValue({
      inProgress: 1,
      savedTotal: 10,
      newSinceYesterday: 1,
    });
    pickLoad.mockResolvedValue(pick);
    contLoad.mockResolvedValue(cont);
    const { container } = render(Page);
    expect(
      await screen.findByText("1 new since yesterday · 10 saved"),
    ).toBeInTheDocument();
    expect(container.querySelector(".hello p")?.textContent).toMatch(
      /^\s*(Morning|Afternoon|Evening)\./,
    );
    expect(screen.getByText("Picked for today")).toBeInTheDocument();
    expect(screen.getByText("Continue reading")).toBeInTheDocument();
    expect(container.querySelector(".feature.solo")).toBeNull();
  });

  it("shows only the greeting and capture field for an empty library", async () => {
    const { container } = render(Page);
    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
    expect(screen.queryByText("Picked for today")).toBeNull();
    expect(screen.queryByText("Continue reading")).toBeNull();
    expect(container.querySelector(".feature")).toBeNull();
  });

  it("claims nothing about the library while the stats are pending", async () => {
    statsLoad.mockReturnValue(new Promise(() => {}));
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalled());
    expect(screen.queryByText(/saved/)).toBeNull();
  });

  it("keeps to the greeting word when the stats fail", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("stats down");
    statsLoad.mockRejectedValue(boom);
    const { container } = render(Page);
    await waitFor(() => expect(error).toHaveBeenCalledWith(boom));
    expect(container.querySelector(".hello p")?.textContent).toMatch(
      /(Morning|Afternoon|Evening)\./,
    );
    expect(screen.queryByText(/saved/)).toBeNull();
  });

  it("still shows Continue reading when the pick fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    pickLoad.mockRejectedValue(new Error("pick down"));
    contLoad.mockResolvedValue(cont);
    render(Page);
    expect(await screen.findByText("Continue reading")).toBeInTheDocument();
    expect(screen.queryByText("Picked for today")).toBeNull();
    expect(error).toHaveBeenCalled();
  });

  it("lets Continue reading take the full width without a pick", async () => {
    contLoad.mockResolvedValue(cont);
    const { container } = render(Page);
    await screen.findByText("Continue reading");
    expect(container.querySelector(".feature.solo")).not.toBeNull();
  });

  it("lets the pick take the full width without Continue reading", async () => {
    pickLoad.mockResolvedValue(pick);
    const { container } = render(Page);
    await screen.findByText("Picked for today");
    expect(container.querySelector(".feature.solo")).not.toBeNull();
  });

  it("keeps the newest modules when two loads resolve out of order", async () => {
    let resolveStale!: (v: unknown) => void;
    statsLoad
      .mockReturnValueOnce(new Promise((r) => (resolveStale = r)))
      .mockResolvedValueOnce({ ...ZERO_STATS, savedTotal: 10 });
    render(Page);
    await waitFor(() => expect(statsLoad).toHaveBeenCalledTimes(1));
    captureSaved.notify();
    expect(await screen.findByText("10 saved")).toBeInTheDocument();
    resolveStale({ ...ZERO_STATS, savedTotal: 3 });
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByText("3 saved")).toBeNull();
    expect(screen.getByText("10 saved")).toBeInTheDocument();
  });

  it("opts the list request out of auto-cancellation", async () => {
    render(Page);
    await waitFor(() => expect(getList).toHaveBeenCalled());
    expect(getList.mock.calls[0]![2]).toMatchObject({ requestKey: null });
  });

  it("shows the list without waiting on the stats and modules", async () => {
    statsLoad.mockReturnValue(new Promise(() => {}));
    pickLoad.mockReturnValue(new Promise(() => {}));
    getList.mockResolvedValue({
      items: [
        {
          id: "a",
          url: "https://example.com/a",
          status: "unread",
          expand: {
            content: { id: "c-a", title: "saved one", extract_status: "ok" },
          },
        },
      ],
    });
    render(Page);
    expect(await screen.findByText("saved one")).toBeInTheDocument();
  });

  it("reloads the modules on a realtime event", async () => {
    render(Page);
    await waitFor(() => expect(subscribe).toHaveBeenCalled());
    expect(pickLoad).toHaveBeenCalledTimes(1);
    const onEvent = subscribe.mock.calls[0]![1] as () => void;
    onEvent();
    await waitFor(() => expect(pickLoad).toHaveBeenCalledTimes(2));
  });
});
