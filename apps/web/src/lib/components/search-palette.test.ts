import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";

// vi.mock factories are hoisted above these module-level consts, so the
// consts themselves must be created via vi.hoisted to avoid a TDZ error
// (matches the pattern already used in routes/library/page.test.ts).
const { goto, fetchLive } = vi.hoisted(() => ({
  goto: vi.fn(),
  fetchLive: vi.fn(),
}));
vi.mock("$app/navigation", () => ({ goto }));
vi.mock("$lib/search/live-client.js", () => ({ fetchLive }));

// Recently-read pb query stub. Defaults to one article with an expanded
// source so tests can assert the title/source rendering without each test
// having to construct its own fixture.
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    collection: () => ({
      getList: vi.fn(async () => ({
        items: [
          {
            id: "recent-1",
            url: "https://docs.example.com/overview",
            expand: {
              content: {
                title: "PocketBase overview",
                expand: {
                  source: {
                    id: "src-1",
                    host: "docs.example.com",
                    name: "Example Docs",
                    favicon: "",
                    favicon_status: "none",
                  },
                },
              },
            },
          },
        ],
      })),
    }),
  }),
}));

import SearchPalette from "./SearchPalette.svelte";
import { searchPalette } from "$lib/stores/search-palette.svelte.js";
import {
  clearRecentSearches,
  pushRecentSearch,
} from "$lib/search/recent-searches.js";

describe("SearchPalette", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearRecentSearches();
    searchPalette.close();
    fetchLive.mockResolvedValue({ articles: [], tags: [], collections: [] });
  });
  afterEach(() => searchPalette.close());

  it("renders nothing when closed", () => {
    render(SearchPalette);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens from the store and shows recent searches when empty", async () => {
    pushRecentSearch("rust");
    render(SearchPalette);
    searchPalette.open();
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    expect(screen.getByText("rust")).toBeInTheDocument();
  });

  it("recently read items show a bold title and their source", async () => {
    render(SearchPalette);
    searchPalette.open();
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    const title = await screen.findByText("PocketBase overview");
    expect(title).toHaveClass("sp-title");
    expect(screen.getByText("Example Docs")).toBeInTheDocument();
  });

  it("fetches live results as the query changes and navigates to a picked article", async () => {
    fetchLive.mockResolvedValue({
      articles: [
        {
          id: "a1",
          title: "Tokio internals",
          snippet: "async",
          sourceName: "blog",
        },
      ],
      tags: [],
      collections: [],
    });
    render(SearchPalette);
    searchPalette.open();
    const input = await screen.findByRole("combobox");
    await fireEvent.input(input, { target: { value: "tokio" } });
    const item = await screen.findByText("Tokio internals");
    await fireEvent.click(item);
    expect(goto).toHaveBeenCalledWith("/read/a1");
    expect(searchPalette.isOpen).toBe(false);
  });

  it("navigates to the filtered library on 'see all'", async () => {
    fetchLive.mockResolvedValue({
      articles: [
        {
          id: "a1",
          title: "Tokio internals",
          snippet: "async",
          sourceName: "blog",
        },
      ],
      tags: [],
      collections: [],
    });
    render(SearchPalette);
    searchPalette.open();
    const input = await screen.findByRole("combobox");
    await fireEvent.input(input, { target: { value: "tokio" } });
    const seeAll = await screen.findByText(/see all/i);
    await fireEvent.click(seeAll);
    expect(goto).toHaveBeenCalledWith("/library?q=tokio");
  });

  it("navigates to a tag-filtered library when a tag is picked", async () => {
    fetchLive.mockResolvedValue({
      articles: [],
      tags: [{ id: "t1", name: "rust" }],
      collections: [],
    });
    render(SearchPalette);
    searchPalette.open();
    const input = await screen.findByRole("combobox");
    await fireEvent.input(input, { target: { value: "rus" } });
    const tag = await screen.findByText("rust");
    await fireEvent.click(tag);
    expect(goto).toHaveBeenCalledWith("/library?tag=t1");
  });

  it("still renders the keyword-phase result when it resolves after the hybrid-phase timer has fired", async () => {
    // Regression test for a shared-AbortController bug: the keyword request
    // (fired at 120ms) is made deliberately slower than the hybrid timer
    // (250ms). If the two phases share one AbortController, the hybrid
    // phase's runSearch() aborts the still in-flight keyword request before
    // it can resolve, so the fast keyword preview never renders. Each phase
    // must own its own controller so an abort in one phase can't cancel a
    // request in the other.
    const keywordResult = {
      articles: [
        {
          id: "kw1",
          title: "Keyword-phase result",
          snippet: "fast",
          sourceName: "blog",
        },
      ],
      tags: [],
      collections: [],
    };
    const hybridResult = {
      articles: [
        {
          id: "hy1",
          title: "Hybrid-phase result",
          snippet: "smart",
          sourceName: "blog",
        },
      ],
      tags: [],
      collections: [],
    };

    fetchLive.mockImplementation(
      (_q: string, mode: "keyword" | "hybrid", signal?: AbortSignal) => {
        if (mode === "keyword") {
          // Simulates network latency long enough that the hybrid-phase
          // timer (250ms) fires while this request is still in flight.
          return new Promise((resolve, reject) => {
            const t = setTimeout(() => resolve(keywordResult), 300);
            signal?.addEventListener("abort", () => {
              clearTimeout(t);
              reject(new DOMException("aborted", "AbortError"));
            });
          });
        }
        return new Promise((resolve) =>
          setTimeout(() => resolve(hybridResult), 5),
        );
      },
    );

    render(SearchPalette);
    searchPalette.open();
    const input = await screen.findByRole("combobox");
    await fireEvent.input(input, { target: { value: "tokio" } });

    expect(
      await screen.findByText("Keyword-phase result", {}, { timeout: 900 }),
    ).toBeInTheDocument();
  });

  it("carries no private CSS overrides", () => {
    const src = readFileSync(
      resolve(import.meta.dirname, "SearchPalette.svelte"),
      "utf8",
    );
    expect(src).not.toContain("!important");
    expect(src).not.toContain("<style");
    expect(src).not.toContain(":global");
  });

  it("uses the palette dialog variant", async () => {
    render(SearchPalette);
    searchPalette.open();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("data-variant", "palette");
  });

  it("copy is sentence case", async () => {
    pushRecentSearch("rust");
    render(SearchPalette);
    searchPalette.open();
    await screen.findByRole("dialog");
    expect(
      screen.getByPlaceholderText("Search your library…"),
    ).toBeInTheDocument();
    expect(await screen.findByText("Recent searches")).toBeInTheDocument();
    expect(await screen.findByText("Recently read")).toBeInTheDocument();
  });

  async function searchFor(query: string, result: Record<string, unknown>) {
    fetchLive.mockResolvedValue({
      articles: [],
      tags: [],
      collections: [],
      ...result,
    });
    render(SearchPalette);
    searchPalette.open();
    const input = await screen.findByRole("combobox");
    await fireEvent.input(input, { target: { value: query } });
  }
  const art = (id: string, snippet = "") => ({
    id,
    title: `Title ${id}`,
    snippet,
    sourceName: "blog",
  });

  it("marks the query's words in a result snippet", async () => {
    await searchFor("tokio", {
      articles: [art("a1", "Inside the Tokio scheduler")],
    });
    const mark = await screen.findByText("Tokio", { selector: "mark" });
    expect(mark.closest("[data-slot='command-item']")).toHaveTextContent(
      "Inside the Tokio scheduler",
    );
  });

  it("renders a snippet as text, never as markup", async () => {
    await searchFor("img", {
      articles: [art("a1", '<img src=x onerror="alert(1)"> img tag')],
    });
    await screen.findByText("Title a1");
    expect(
      document.querySelector("[data-slot='dialog-content'] img"),
    ).toBeNull();
  });

  it("counts results exactly under the cap", async () => {
    await searchFor("tokio", {
      articles: [art("a1"), art("a2"), art("a3")],
    });
    expect(await screen.findByText(/see all 3 results/i)).toBeInTheDocument();
    expect(screen.queryByText(/3\+/)).toBeNull();
  });

  it("gives each kind of result its icon", async () => {
    await searchFor("rust", {
      articles: [art("a1")],
      tags: [{ id: "t1", name: "rust" }],
      collections: [{ id: "c1", name: "Rust reading" }],
    });
    const item = async (text: string) =>
      (await screen.findByText(text)).closest("[data-slot='command-item']")!;
    expect(
      (await item("Title a1")).querySelector(".lucide-file-text"),
    ).not.toBeNull();
    expect(
      (await item("Rust reading")).querySelector(".lucide-folder"),
    ).not.toBeNull();
    const tag = screen
      .getAllByText("rust")
      .find((el) => el.closest("[data-slot='command-item']"))!;
    expect(
      tag.closest("[data-slot='command-item']")!.querySelector(".lucide-hash"),
    ).not.toBeNull();
  });

  it("gives recent searches their icon", async () => {
    pushRecentSearch("rust");
    render(SearchPalette);
    searchPalette.open();
    const recent = (await screen.findByText("rust")).closest(
      "[data-slot='command-item']",
    )!;
    expect(recent.querySelector(".lucide-history")).not.toBeNull();
  });

  it("offers Cancel on phones, which closes the palette", async () => {
    render(SearchPalette);
    searchPalette.open();
    const cancel = await screen.findByRole("button", { name: "Cancel" });
    // Phones only: the palette is full screen there, with no other way out.
    expect(cancel).toHaveClass("sm:hidden");
    await fireEvent.click(cancel);
    expect(searchPalette.isOpen).toBe(false);
  });

  // The item row wraps; a long title must wrap inside the text column, not
  // push the icon onto a line of its own.
  it("keeps an article's icon beside its text", async () => {
    await searchFor("tokio", { articles: [art("a1", "tokio")] });
    const item = (await screen.findByText("Title a1")).closest(
      "[data-slot='command-item']",
    )!;
    const [icon, body, ...rest] = [...item.children];
    expect(rest).toEqual([]);
    expect(icon!.matches("svg.lucide-file-text")).toBe(true);
    expect(body).toHaveClass("flex-1", "min-w-0");
    expect(body).toHaveTextContent("Title a1");
  });
});
