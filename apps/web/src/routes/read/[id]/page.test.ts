import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  beforeAll,
  afterEach,
} from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/svelte";

// jsdom doesn't implement IntersectionObserver (github.com/jsdom/jsdom/issues/2032).
// The marker-swipe motif inside the reader's prose constructs one, so mounting
// the page here needs this to exist. Scoped to this file only (not vitest-setup.ts) —
// reveal.test.ts specifically asserts behavior for when it's ABSENT, so a
// global polyfill would break that test.
class IntersectionObserverStub implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin: string = "";
  readonly thresholds: ReadonlyArray<number> = [];
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}
globalThis.IntersectionObserver =
  IntersectionObserverStub as unknown as typeof IntersectionObserver;

// Reader page reads matchMedia for the desktop/mobile split; default to mobile
// so the mobile chrome (bottom bar, sheets, floating back link) renders here.
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

// --- mocks (vi.mock calls are hoisted by vitest above all imports) ----------

const defaultArticle = () => ({
  id: "art1",
  url: "https://example.com/p",
  status: "unread",
  progress: 0,
  expand: {
    content: {
      id: "c1",
      title: "Test Article",
      content_html: "<p>hello world</p>",
      extract_status: "ok",
    },
  },
});

// Shared spies so individual tests can override resolved/rejected values
// with mockResolvedValueOnce/mockRejectedValueOnce before render().
const articleGetOne = vi.fn().mockResolvedValue(defaultArticle());
const articleUpdate = vi.fn().mockResolvedValue({});
const articleDelete = vi.fn().mockResolvedValue(undefined);
const usersUpdate = vi.fn().mockResolvedValue({});
const collectionItemCreate = vi.fn().mockResolvedValue({ id: "ci1" });
const collectionItemList = vi.fn().mockResolvedValue([]);
const highlightsList = vi.fn().mockResolvedValue([]);

vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    authStore: { model: { id: "u1" } },
    filter: (s: string) => s,
    collection: (name: string) => {
      if (name === "articles") {
        return {
          getOne: articleGetOne,
          update: articleUpdate,
          delete: articleDelete,
          getFullList: vi.fn().mockResolvedValue([]),
        };
      }
      if (name === "users") {
        return {
          getOne: vi.fn().mockResolvedValue({ id: "u1", reader_prefs: null }),
          update: usersUpdate,
        };
      }
      if (name === "collection_items") {
        return {
          create: collectionItemCreate,
          getFullList: collectionItemList,
        };
      }
      if (name === "highlights") {
        return {
          getFullList: highlightsList,
          create: vi.fn().mockResolvedValue({ id: "new1" }),
          delete: vi.fn().mockResolvedValue(undefined),
        };
      }
      // highlights, article_tags — all empty
      return {
        getFullList: vi.fn().mockResolvedValue([]),
        getFirstListItem: vi.fn().mockResolvedValue({ id: "tag1" }),
        create: vi.fn().mockResolvedValue({ id: "new1" }),
        delete: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue({}),
      };
    },
  }),
}));

// Provide the page store that the component reads for $page.params.id.
// The reader page imports from $app/stores (Svelte 4 store API), which the
// vitest config does not alias; vi.mock intercepts it here.
const location = vi.hoisted(() => ({ search: "" }));
vi.mock("$app/stores", () => ({
  page: {
    subscribe: (fn: (v: unknown) => void) => {
      fn({
        params: { id: "art1" },
        url: new URL(`http://localhost/read/art1${location.search}`),
        // The reader's collections come from the root layout load, not its
        // own PocketBase query.
        data: {
          collections: [
            { id: "col1", name: "physics", slug: "physics", count: 2 },
          ],
        },
      });
      return () => {};
    },
  },
}));

// Mock @readmepls/core to avoid pulling in @apache-annotator/dom, which
// transitively imports optimal-select. The optimal-select alias that fixes its
// broken package.json entry is only present in vite.config.ts, not
// vitest.config.ts, so the import would crash without this mock.
vi.mock("@readmepls/core", () => ({
  withReaderDefaults: (partial?: Record<string, unknown>) => ({
    font: "sans",
    size: 18,
    lineHeight: 1.6,
    width: "normal",
    theme: "light",
    ...(partial ?? {}),
  }),
  anchoring: {
    anchor: vi.fn().mockResolvedValue(null),
    describe: vi.fn(),
  },
  rangeOver: vi.fn(() => document.createRange()),
  slugify: (s: string) => s.toLowerCase().replace(/\s+/g, "-"),
  STARTED_THRESHOLD: 0.02,
  FINISHED_THRESHOLD: 0.98,
  // Real (not stubbed) — pure functions with no problematic transitive deps,
  // needed by buildTocFromDom's legacy-fallback toc parsing.
  nestHeadings: (items: { id: string; text: string; level: number }[]) => {
    const roots: unknown[] = [];
    const stack: { level: number; children: unknown[] }[] = [];
    for (const it of items) {
      const node = { ...it, children: [] as unknown[] };
      while (stack.length && stack[stack.length - 1]!.level >= node.level)
        stack.pop();
      if (stack.length === 0) roots.push(node);
      else stack[stack.length - 1]!.children.push(node);
      stack.push(node);
    }
    return roots;
  },
  makeIdDeduper: (reserved?: Iterable<string>) => {
    const seen = new Map<string, number>();
    if (reserved)
      for (const r of reserved) if (r) seen.set(r, (seen.get(r) ?? 0) + 1);
    return (base: string) => {
      const key = base || "section";
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      return n === 1 ? key : `${key}-${n}`;
    };
  },
}));

// Stub DOM highlight helpers. unmarkAll is always called (even with 0
// highlights) inside renderMarks(). The real impl manipulates DOM node trees
// in ways that require a real browser layout engine — stub it here.
vi.mock("$lib/highlight/render", () => ({
  markRange: vi.fn(),
  unmarkAll: vi.fn(),
}));

// Real implementations, with measureMarks spied so a test can see the
// highlight map being re-measured.
vi.mock("$lib/reader/highlight-map.js", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("$lib/reader/highlight-map.js")>();
  return { ...real, measureMarks: vi.fn(real.measureMarks) };
});

// $app/navigation is already aliased in vitest.config.ts to
// src/__mocks__/app-navigation.ts, which exports goto as vi.fn(). Import it
// after mocks are registered so the same reference is available for assertions.
import ReaderPage from "./+page.svelte";
import { goto, afterNavigate, invalidateAll } from "$app/navigation";
import { anchoring } from "@readmepls/core";
import { unmarkAll } from "$lib/highlight/render";
import { measureMarks } from "$lib/reader/highlight-map.js";

// ---------------------------------------------------------------------------

describe("reader page — delete error path", () => {
  beforeEach(() => {
    // Reset call history (not implementations) so assertions don't leak
    // across tests. articleDelete keeps its mockResolvedValue default.
    vi.clearAllMocks();
  });

  it("surfaces an error and does NOT navigate when delete rejects", async () => {
    // Make the next call to articles.delete() fail
    articleDelete.mockRejectedValueOnce(new Error("server error"));

    render(ReaderPage);

    // Wait for onMount to fetch the article and render the content branch
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // Article actions (archive/delete/add to collection) live in the mobile
    // "more" sheet — open it before interacting with anything inside.
    await fireEvent.click(screen.getByText("More"));

    // Trigger the confirm-delete dialog
    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    // Confirm the deletion (the button inside ConfirmAction)
    await fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      }),
    );

    // Error alert must appear with the exact production message
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Couldn't delete that. Try again.",
      ),
    );

    // Navigation must NOT have been attempted on failure
    expect(goto).not.toHaveBeenCalled();
  });

  it("no longer offers to create collections from the reader", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));
    expect(screen.queryByLabelText(/new collection/i)).not.toBeInTheDocument();
    expect(screen.getByText("Add to collection")).toBeInTheDocument();
  });

  it("archives the article and navigates to the library", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));
    await fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    // The shell's collection counts and the library list are stale now.
    await waitFor(() =>
      expect(goto).toHaveBeenCalledWith("/library", { invalidateAll: true }),
    );
  });

  it("names the article in the delete confirmation", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));
    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      within(await screen.findByRole("alertdialog")).getByText(
        "“Test Article”, its highlights and any share link will be deleted. This can't be undone.",
      ),
    ).toBeInTheDocument();
  });

  it("refreshes shell data after deleting", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));
    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    await waitFor(() =>
      expect(goto).toHaveBeenCalledWith("/library", { invalidateAll: true }),
    );
  });

  it("refreshes shell data after adding to a collection", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));
    await fireEvent.click(
      await screen.findByRole("button", { name: /physics/ }),
    );
    await waitFor(() => expect(collectionItemCreate).toHaveBeenCalled());
    // The sidebar's collection counts come from the root layout load.
    await waitFor(() => expect(invalidateAll).toHaveBeenCalled());
  });

  it("marks the collections the article is in, and adds the new one after adding", async () => {
    collectionItemList.mockResolvedValueOnce([]);
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(collectionItemList).toHaveBeenCalledTimes(1);
    await fireEvent.click(screen.getByText("More"));
    const physics = await screen.findByRole("button", { name: /physics/ });
    expect(physics).not.toHaveTextContent("Already added");
    await fireEvent.click(physics);
    await waitFor(() => expect(collectionItemCreate).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /physics/ })).toHaveTextContent(
        "Already added",
      ),
    );
    // Known locally after the add; no refetch.
    expect(collectionItemList).toHaveBeenCalledTimes(1);
  });

  it("does not flush a progress write on teardown after a successful delete", async () => {
    // computeProgress() still runs during the onDestroy flush attempt; give it
    // real geometry so it doesn't throw, even though the point is that the
    // update call should never reach articles.update at all.
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    const { unmount } = render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByText("More"));

    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      }),
    );

    await waitFor(() =>
      expect(goto).toHaveBeenCalledWith("/library", {
        invalidateAll: true,
      }),
    );

    articleUpdate.mockClear(); // ignore any pre-delete writes (e.g. mount-time status update)

    unmount();

    expect(articleUpdate).not.toHaveBeenCalledWith(
      "art1",
      expect.objectContaining({ progress: expect.anything() }),
    );
  });
});

describe("reader page — progress", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    articleGetOne.mockResolvedValue(defaultArticle());
    articleUpdate.mockResolvedValue({});
  });

  it("seeds the progress bar from the loaded article before any scroll", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      progress: 0.42,
    });
    // The progress strip itself renders in +layout.svelte (see release-transform-
    // containing-block.ts for why); this component only pushes into the
    // "readProgress" context it's given, so assert against that instead of a
    // local DOM node.
    const setProgress = vi.fn();
    render(ReaderPage, {
      context: new Map([["readProgress", { set: setProgress }]]),
    });
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(setProgress).toHaveBeenCalledWith(0.42);
  });

  it("saves progress after the debounced scroll delay", async () => {
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    // The scroll listener attaches after resolveInitialScroll but before
    // loadHighlights/loadTags/loadCollections; unmarkAll (called inside
    // loadHighlights) is the first reliable signal it's live — "Test Article"
    // appears several awaits earlier and races the listener attachment.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());

    // Switch to fake timers only after the initial render/network resolution
    // has settled — waitFor's internal polling relies on real timers, so
    // enabling fake timers earlier would deadlock it.
    vi.useFakeTimers();
    Object.defineProperty(window, "scrollY", {
      value: 600,
      configurable: true,
    });
    await fireEvent.scroll(window);
    expect(articleUpdate).not.toHaveBeenCalledWith("art1", { progress: 0.5 });

    await vi.advanceTimersByTimeAsync(400);
    expect(articleUpdate).toHaveBeenCalledWith("art1", { progress: 0.5 });

    vi.useRealTimers();
  });

  it("flushes the pending save immediately when the component unmounts", async () => {
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    const { unmount } = render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    // See "saves progress after the debounced scroll delay" — the scroll
    // listener attaches later than the article content renders.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());
    articleUpdate.mockClear(); // ignore the mount-time "status: reading" write

    // max = 2000 - 800 = 1200; scrollY 300 -> progress 0.25
    Object.defineProperty(window, "scrollY", {
      value: 300,
      configurable: true,
    });
    await fireEvent.scroll(window); // debounce timer now pending, hasn't fired

    unmount();
    expect(articleUpdate).toHaveBeenCalledWith("art1", { progress: 0.25 });
  });

  it("does not corrupt progress using the destination page's geometry when torn down mid-navigation", async () => {
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    const { unmount } = render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    // See "saves progress after the debounced scroll delay" — the scroll
    // listener attaches later than the article content renders.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());
    articleUpdate.mockClear();

    // max = 2000 - 800 = 1200; scrollY 600 -> progress 0.5
    Object.defineProperty(window, "scrollY", {
      value: 600,
      configurable: true,
    });
    await fireEvent.scroll(window);

    // In a real SPA navigation, SvelteKit swaps the outgoing page's DOM for
    // the destination page's (e.g. the short library list) before/while this
    // component's onDestroy fires. Simulate that by shrinking scrollHeight
    // out from under the component right before unmount: a naive re-measure
    // at teardown would see max <= 0 and wrongly mark the article "finished".
    Object.defineProperty(document.body, "scrollHeight", {
      value: 100,
      configurable: true,
    });

    unmount();

    expect(articleUpdate).toHaveBeenCalledWith("art1", { progress: 0.5 });
    expect(articleUpdate).not.toHaveBeenCalledWith("art1", { progress: 1 });
  });

  it("flushes the pending save when the tab is hidden", async () => {
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    // See "saves progress after the debounced scroll delay" — the scroll
    // listener attaches later than the article content renders.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());
    articleUpdate.mockClear();

    // max = 2000 - 800 = 1200; scrollY 1200 -> progress 1 (clamped, reached bottom)
    Object.defineProperty(window, "scrollY", {
      value: 1200,
      configurable: true,
    });
    await fireEvent.scroll(window); // debounce timer now pending

    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));

    expect(articleUpdate).toHaveBeenCalledWith("art1", { progress: 1 });
  });

  it("resumes scroll to the saved position for an in-progress article", async () => {
    articleGetOne.mockResolvedValueOnce({ ...defaultArticle(), progress: 0.5 });
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    window.scrollTo = vi.fn();

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // max = 2000 - 800 = 1200; target = 0.5 * 1200 = 600
    // Svelte's tick() resolves one microtask after its internal flushSync (see
    // svelte/internal/client/runtime.js), one tick later than the DOM mutation
    // testing-library's MutationObserver-backed waitFor above reacts to — so
    // this check needs its own waitFor rather than a bare assertion.
    await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith(0, 600));
  });

  it("does not resume a barely-started article", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      progress: 0.01,
    });
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    window.scrollTo = vi.fn();

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // resolveInitialScroll() runs synchronously before loadHighlights() is
    // awaited in onMount, and unmarkAll() is the first thing loadHighlights'
    // renderMarks() does (see +page.svelte). Waiting for it confirms
    // resolveInitialScroll has already had its chance to call scrollTo —
    // without this, the assertion below would resolve one microtask too
    // early (same race documented on the sibling "resumes scroll..." test
    // above) and pass vacuously regardless of whether the STARTED_THRESHOLD
    // gate is implemented correctly.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("does not resume a finished article", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      progress: 0.99,
    });
    Object.defineProperty(document.body, "scrollHeight", {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    window.scrollTo = vi.fn();

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // Same race as "does not resume a barely-started article" above — wait for
    // unmarkAll (called inside loadHighlights, which runs right after
    // resolveInitialScroll in onMount) so the assertion below doesn't resolve
    // one microtask too early and pass vacuously.
    await waitFor(() => expect(unmarkAll).toHaveBeenCalled());

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("links to the original article in a new tab", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    const link = screen.getByRole("link", { name: /open original/i });
    expect(link).toHaveAttribute("href", "https://example.com/p");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("does not render the original link for a non-http url", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      url: "javascript:alert(1)",
    });
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("link", { name: /open original/i }),
    ).not.toBeInTheDocument();
  });

  it("marks a short article finished immediately, with no scroll required", async () => {
    articleGetOne.mockResolvedValueOnce({ ...defaultArticle(), progress: 0 });
    Object.defineProperty(document.body, "scrollHeight", {
      value: 400,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });

    const setProgress = vi.fn();
    render(ReaderPage, {
      context: new Map([["readProgress", { set: setProgress }]]),
    });
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    await waitFor(() =>
      expect(articleUpdate).toHaveBeenCalledWith("art1", { progress: 1 }),
    );
    expect(setProgress).toHaveBeenCalledWith(1);
  });
});

describe("reader page — chapters sidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
  });

  it("shows a chapters sidebar built from article headings, opened from the mobile bar", async () => {
    // No worker-emitted toc on this content record — legacy fallback path
    // should parse the rendered headings out of content_html itself.
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      expand: {
        content: {
          id: "c1",
          title: "Test Article",
          content_html:
            "<h2>First Chapter</h2><p>...</p><h2>Second Chapter</h2>",
          extract_status: "ok",
        },
      },
    });

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // On mobile the toc lives inside a sheet, not on the page by default —
    // it only appears once the bar's "chapters" item is tapped.
    // The bar's "chapters" item only appears once resolveToc() has run (a tick
    // or more after the article heading first renders) — findByText retries
    // until then rather than racing a synchronous getByText.
    await fireEvent.click(await screen.findByText("Chapters"));

    const nav = await screen.findByRole("navigation", { name: "Chapters" });
    expect(nav).toBeTruthy();
    // Scoped to the nav — content_html's real <h2>First Chapter</h2> also
    // renders in the article body itself, so an unscoped query would match twice.
    expect(within(nav).getByText("First Chapter")).toBeTruthy();
  });

  it("marks the chapter the reader has scrolled into", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      expand: {
        content: {
          id: "c1",
          title: "Test Article",
          content_html:
            "<h2>First Chapter</h2><p>...</p><h2>Second Chapter</h2>",
          extract_status: "ok",
        },
      },
    });

    // jsdom lays nothing out, so place the headings by hand: the first has
    // scrolled past the top third, the second has not.
    const tops: Record<string, number> = {
      "First Chapter": -200,
      "Second Chapter": 600,
    };
    const rect = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: Element) {
        const top = tops[(this.textContent ?? "").trim()] ?? 0;
        return { top, bottom: top + 30, height: 30 } as DOMRect;
      });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    // Mid-article: tall enough that the page has not bottomed out, which is
    // what switches the spy to its last-heading-on-screen rule.
    Object.defineProperty(document.body, "scrollHeight", {
      value: 4000,
      configurable: true,
    });
    Object.defineProperty(window, "scrollY", {
      value: 400,
      configurable: true,
    });

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    await fireEvent.scroll(window);
    await fireEvent.click(await screen.findByText("Chapters"));
    const nav = await screen.findByRole("navigation", { name: "Chapters" });
    await waitFor(() =>
      expect(
        within(nav).getByRole("button", { name: "First Chapter" }),
      ).toHaveAttribute("aria-current", "location"),
    );
    expect(
      within(nav).getByRole("button", { name: "Second Chapter" }),
    ).not.toHaveAttribute("aria-current");
    rect.mockRestore();
  });
});

describe("reader page — mobile control chrome", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
  });

  it("shows the mobile control bar and opens chapters from it", async () => {
    articleGetOne.mockResolvedValueOnce({
      ...defaultArticle(),
      expand: {
        content: {
          id: "c1",
          title: "Test Article",
          content_html:
            "<h2>First Chapter</h2><p>...</p><h2>Second Chapter</h2>",
          extract_status: "ok",
        },
      },
    });

    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );

    // bar present
    expect(
      await screen.findByRole("navigation", { name: "Reader controls" }),
    ).toBeTruthy();
    // header exit present
    expect(screen.getByRole("link", { name: "Back" })).toBeTruthy();
    // no visible chapters nav until the bar item is tapped
    // The bar's "chapters" item only appears once resolveToc() has run (a tick
    // or more after the article heading first renders) — findByText retries
    // until then rather than racing a synchronous getByText.
    await fireEvent.click(await screen.findByText("Chapters"));
    const nav = await screen.findByRole("navigation", { name: "Chapters" });
    expect(nav).toBeTruthy();
    // Scoped to the nav — content_html's real <h2>First Chapter</h2> also
    // renders in the article body itself, so an unscoped query would match twice.
    expect(within(nav).getByText("First Chapter")).toBeTruthy();
  });

  it("renders no typography settings controls", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(
      document.querySelector(
        '[aria-label*="text size" i], [aria-label*="font" i], [aria-label*="line height" i], [aria-label*="width" i]',
      ),
    ).toBeNull();
  });
});

describe("reader page — focused chrome", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
  });

  it("renders no app sidebar", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(document.querySelector('nav[aria-label="Main"]')).toBeNull();
  });

  it("sends Back to the library on a fresh deep link", async () => {
    render(ReaderPage);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
      "href",
      "/library",
    );
  });

  it("sends Back to where the reader was entered from", async () => {
    render(ReaderPage);
    const cb = vi.mocked(afterNavigate).mock.calls.at(-1)![0];
    cb({
      from: { url: new URL("http://localhost/collections/physics") },
    } as never);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
        "href",
        "/collections/physics",
      ),
    );
    // Moving on to another article keeps the original origin.
    cb({ from: { url: new URL("http://localhost/read/art0") } } as never);
    await Promise.resolve();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
      "href",
      "/collections/physics",
    );
  });

  it("keeps the origin's query string for Back", async () => {
    render(ReaderPage);
    const cb = vi.mocked(afterNavigate).mock.calls.at(-1)![0];
    cb({ from: { url: new URL("http://localhost/library?tag=x") } } as never);
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute(
        "href",
        "/library?tag=x",
      ),
    );
  });

  it("closes the navigation overlay on navigation", async () => {
    render(ReaderPage);
    await fireEvent.click(
      screen.getByRole("button", { name: "Open navigation" }),
    );
    await screen.findByRole("link", { name: "Home" });
    // The page component is reused across /read/a -> /read/b.
    const cb = vi.mocked(afterNavigate).mock.calls.at(-1)![0];
    cb({ from: { url: new URL("http://localhost/read/art0") } } as never);
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Home" })).toBeNull(),
    );
  });

  it("opens the navigation overlay from the header menu", async () => {
    render(ReaderPage);
    await fireEvent.click(
      screen.getByRole("button", { name: "Open navigation" }),
    );
    expect(await screen.findByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});

describe("reader page — focused desktop", () => {
  const article = {
    ...defaultArticle(),
    expand: {
      content: {
        id: "c1",
        title: "Test Article",
        content_html:
          '<h2>First Chapter</h2><p><mark data-hl-id="h1">kept one</mark></p>' +
          '<h2>Second Chapter</h2><p><mark data-hl-id="h2">kept two</mark></p>',
        extract_status: "ok",
      },
    },
  };

  const highlight = (id: string, text: string) => ({
    id,
    user: "u1",
    article: "art1",
    text,
    prefix: "",
    suffix: "",
    start_offset: 0,
    end_offset: 8,
    color: "terracotta",
    note: "",
    created: "2026-11-02 10:00:00.000Z",
  });

  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
    articleGetOne.mockResolvedValue(article);
    // The focused layout starts at lg; everything narrower keeps the phone bar.
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: query.includes("64rem") || query.includes("1024px"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
    // jsdom lays nothing out: give the page a document to measure against.
    Object.defineProperty(document.body, "scrollHeight", {
      value: 4000,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
  });

  const seedHighlights = () => {
    highlightsList.mockResolvedValue([
      highlight("h1", "kept one"),
      highlight("h2", "kept two"),
      highlight("h3", "lost passage"),
    ]);
    // The first two anchor; the third is an orphan.
    vi.mocked(anchoring.anchor)
      .mockResolvedValueOnce({} as Range)
      .mockResolvedValueOnce({} as Range)
      .mockResolvedValue(null);
  };

  it("leaves the reading-tools rail behind", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Test Article", level: 1 }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByLabelText(/^reading tools$/i)).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Reader controls" }),
    ).toBeNull();
  });

  it("puts the chapters on the left edge and the highlights on the right", async () => {
    seedHighlights();
    render(ReaderPage);
    expect(
      await screen.findByRole("navigation", { name: "Chapters" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Highlight: kept one" }),
    ).toBeInTheDocument();
    // The orphan has no mark to measure, so the map never places it.
    expect(screen.queryByRole("button", { name: /lost passage/ })).toBeNull();
  });

  // Review Focus 4: the badge counts orphans too.
  it("counts anchored and orphaned highlights in the header", async () => {
    seedHighlights();
    render(ReaderPage);
    expect(
      await screen.findByRole("button", { name: "Highlights, 3" }),
    ).toBeInTheDocument();
  });

  it("opens the panel with every highlight from the header", async () => {
    seedHighlights();
    render(ReaderPage);
    await fireEvent.click(
      await screen.findByRole("button", { name: "Highlights, 3" }),
    );
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("lost passage")).toBeInTheDocument();
    expect(
      within(panel).getAllByRole("button", { name: /^Delete highlight/ }),
    ).toHaveLength(3);
  });

  it("lists the shell's collections in the header actions menu", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Test Article", level: 1 }),
      ).toBeInTheDocument(),
    );
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: /physics/ }),
    ).toBeInTheDocument();
  });

  // Review Focus 1: an article without headings gets no chapter column.
  it("has no chapter column in an article without headings", async () => {
    articleGetOne.mockResolvedValue({
      ...defaultArticle(),
      expand: {
        content: {
          id: "c1",
          title: "Test Article",
          content_html: "<p>no headings here</p>",
          extract_status: "ok",
        },
      },
    });
    render(ReaderPage);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Test Article", level: 1 }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByRole("navigation", { name: "Chapters" })).toBeNull();
  });
});

describe("reader page — making a highlight on a phone", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
    articleGetOne.mockResolvedValue(defaultArticle());
    // Undo the focused-desktop block's stub: this one is a phone.
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  });

  /** Stand in for a touch selection over the article text. */
  const select = (collapsed: boolean) => {
    const node = screen.getByText("hello world");
    const range = {
      getBoundingClientRect: () => ({ left: 10, top: 20, bottom: 40 }),
    } as unknown as Range;
    vi.spyOn(window, "getSelection").mockReturnValue({
      isCollapsed: collapsed,
      anchorNode: node,
      rangeCount: 1,
      getRangeAt: () => range,
      removeAllRanges: () => {},
    } as unknown as Selection);
    document.dispatchEvent(new Event("selectionchange"));
  };

  it("swaps the control bar for the highlight tray while text is selected", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    expect(
      await screen.findByRole("navigation", { name: "Reader controls" }),
    ).toBeInTheDocument();

    select(false);
    const tray = await screen.findByRole("dialog", { name: "Add highlight" });
    expect(within(tray).getByRole("button", { name: "Yellow" })).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Reader controls" }),
    ).toBeNull();

    // Tapping elsewhere collapses the selection and gives the bar back.
    select(true);
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Add highlight" }),
      ).toBeNull(),
    );
    expect(
      screen.getByRole("navigation", { name: "Reader controls" }),
    ).toBeInTheDocument();
  });
});

describe("reader page — phone chrome", () => {
  const withChapters = () => ({
    ...defaultArticle(),
    expand: {
      content: {
        id: "c1",
        title: "Test Article",
        content_html:
          "<h2>First Chapter</h2><p>hello world</p><h2>Second Chapter</h2>",
        extract_status: "ok",
      },
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
    articleGetOne.mockResolvedValue(withChapters());
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  const bar = () => screen.getByRole("navigation", { name: "Reader controls" });

  it("opens the chapters sheet, then jumps and closes it", async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    render(ReaderPage);
    await fireEvent.click(await screen.findByText("Chapters"));
    const sheet = await screen.findByRole("dialog");
    const row = within(sheet).getByRole("button", { name: "Second Chapter" });
    await fireEvent.click(row);
    expect(scrollIntoView).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    scrollIntoView.mockRestore();
  });

  it("opens the article's actions from More", async () => {
    render(ReaderPage);
    await fireEvent.click(await screen.findByText("More"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("More")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Archive" }),
    ).toBeInTheDocument();
  });

  it("opens the tag picker sheet from More's Tags row", async () => {
    render(ReaderPage);
    await fireEvent.click(await screen.findByText("More"));
    await fireEvent.click(await screen.findByTestId("tags-row"));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Tags")).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Done" }),
    ).toBeInTheDocument();
  });

  it("brings the tucked chrome back on a tap with nothing selected", async () => {
    render(ReaderPage);
    await waitFor(() =>
      expect(screen.getByText("Test Article")).toBeInTheDocument(),
    );
    // Scrolling down tucks the bar away.
    Object.defineProperty(window, "scrollY", {
      value: 400,
      configurable: true,
    });
    await fireEvent.scroll(window);
    await waitFor(() => expect(bar()).toHaveAttribute("data-hidden", "true"));

    await fireEvent.click(screen.getByText("hello world"));
    await waitFor(() => expect(bar()).toHaveAttribute("data-hidden", "false"));
  });
});

describe("reader page — extraction states", () => {
  const failed = (reason: string | null) => ({
    ...defaultArticle(),
    url: "https://en.wikipedia.org/wiki/Navier-Stokes",
    expand: {
      content: {
        id: "c1",
        title: "",
        content_html: "",
        extract_status: "failed",
        failure_reason: reason,
      },
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    articleUpdate.mockResolvedValue({});
    articleGetOne.mockResolvedValue(defaultArticle());
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  });

  it("explains a failed extraction instead of showing a blank article", async () => {
    articleGetOne.mockResolvedValue(failed("Blocked by paywall"));
    render(ReaderPage);
    expect(await screen.findByText("Blocked by paywall.")).toBeInTheDocument();
    // The title falls back to the URL, since there is none.
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "en.wikipedia.org/wiki/Navier-Stokes",
    );
    // No chapters, highlights or bar to offer on a page with no text.
    expect(screen.queryByRole("navigation", { name: "Chapters" })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Reader controls" }),
    ).toBeNull();
  });

  it("deletes a failed article from its notice, after confirming", async () => {
    articleGetOne.mockResolvedValue(failed("Blocked by paywall"));
    render(ReaderPage);
    await fireEvent.click(
      await screen.findByRole("button", { name: /Delete/ }),
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText("Delete this article?"),
    ).toBeInTheDocument();
    // The failed fixture has no title, so the message says This article.
    expect(
      within(dialog).getByText(
        "This article, its highlights and any share link will be deleted. This can't be undone.",
      ),
    ).toBeInTheDocument();
    await fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );
    await waitFor(() => expect(articleDelete).toHaveBeenCalledWith("art1"));
    expect(goto).toHaveBeenCalled();
  });

  it("asks the server to try the extraction again", async () => {
    articleGetOne.mockResolvedValue(failed(null));
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(ReaderPage);
    await fireEvent.click(await screen.findByRole("button", { name: /Retry/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("/api/retry");
    expect(JSON.parse(init.body as string)).toEqual({ articleId: "art1" });
    vi.unstubAllGlobals();
  });

  it("notes a partial extraction above the text it did get", async () => {
    articleGetOne.mockResolvedValue({
      ...defaultArticle(),
      expand: {
        content: {
          id: "c1",
          title: "Test Article",
          content_html: "<p>hello world</p>",
          extract_status: "partial",
          failure_reason: "Recovered from web archive",
        },
      },
    });
    render(ReaderPage);
    expect(
      await screen.findByText("Recovered from web archive."),
    ).toBeInTheDocument();
    expect(screen.getByText("hello world")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
  });

  it("marks the end of a readable article", async () => {
    render(ReaderPage);
    expect(await screen.findByText("End of article")).toBeInTheDocument();
  });
});

describe("reader page — highlight map follows the article", () => {
  class FakeResizeObserver {
    static all: FakeResizeObserver[] = [];
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
    constructor(public callback: ResizeObserverCallback) {
      FakeResizeObserver.all.push(this);
    }
  }
  beforeEach(() => {
    FakeResizeObserver.all = [];
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Late images grow the article without resizing the window.
  it("re-measures when the article body resizes, and stops on unmount", async () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    const { unmount } = render(ReaderPage);
    const text = await screen.findByText("hello world");
    const body = FakeResizeObserver.all.find((o) =>
      o.observe.mock.calls.some(([el]) => (el as Element).contains(text)),
    );
    expect(body).toBeDefined();
    vi.mocked(measureMarks).mockClear();
    body!.callback([], body as unknown as ResizeObserver);
    expect(measureMarks).toHaveBeenCalled();
    unmount();
    expect(body!.disconnect).toHaveBeenCalled();
  });

  it("still opens where ResizeObserver doesn't exist", async () => {
    vi.stubGlobal("ResizeObserver", undefined);
    render(ReaderPage);
    expect(await screen.findByText("hello world")).toBeInTheDocument();
  });
});

describe("opening at a highlight", () => {
  const scrollIntoView = vi.fn();
  const size = (scrollHeight: number) => {
    Object.defineProperty(document.body, "scrollHeight", {
      value: scrollHeight,
      configurable: true,
    });
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
  };
  const scrollTo = (y: number) => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  };
  const progressWrites = () =>
    articleUpdate.mock.calls.filter(([, body]) => "progress" in body);

  beforeEach(() => {
    location.search = "?highlight=h1";
    size(2000);
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.scrollTo = vi.fn();
    articleUpdate.mockClear();
    // markRange is stubbed here, so the body arrives with its mark in place.
    const base = defaultArticle();
    base.expand.content.content_html =
      '<p>hello <mark data-hl-id="h1">world</mark></p>';
    articleGetOne.mockResolvedValueOnce({ ...base, progress: 0.5 });
    highlightsList.mockResolvedValue([]);
  });
  afterEach(() => {
    location.search = "";
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    vi.useRealTimers();
  });

  it("goes to the highlight instead of the saved place", async () => {
    render(ReaderPage);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
    expect(scrollIntoView.mock.contexts[0]).toHaveAttribute("data-hl-id", "h1");
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "instant",
      block: "center",
    });
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("keeps the saved place until the reader scrolls on their own", async () => {
    const { unmount } = render(ReaderPage);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    vi.useFakeTimers();
    scrollTo(120); // the jump itself
    vi.advanceTimersByTime(1000);
    expect(progressWrites()).toEqual([]);

    window.dispatchEvent(new Event("wheel"));
    scrollTo(300);
    vi.advanceTimersByTime(1000);
    expect(progressWrites()).toEqual([["art1", { progress: 0.25 }]]);
    unmount();
  });

  it("leaves the saved place as it was when the reader just looks and leaves", async () => {
    const { unmount } = render(ReaderPage);
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    scrollTo(120);
    unmount();
    for (const [, body] of progressWrites()) expect(body.progress).toBe(0.5);
  });

  it("says so and resumes as usual when the highlight isn't in the text", async () => {
    location.search = "?highlight=gone";
    render(ReaderPage);
    expect(
      await screen.findByText(
        "Couldn't find that highlight. The article may have changed.",
      ),
    ).toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 600);
    // Resuming leaves the top of the page far behind, so the message is pinned
    // to the screen, and can be put away.
    const notice = screen.getByRole("status");
    expect(notice).toHaveClass("fixed");
    await fireEvent.click(
      within(notice).getByRole("button", { name: "Dismiss" }),
    );
    expect(screen.queryByText(/Couldn't find that highlight/)).toBeNull();
  });
});
