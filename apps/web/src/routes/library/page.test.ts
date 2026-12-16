import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  within,
  fireEvent,
  waitFor,
} from "@testing-library/svelte";
// The vitest alias for $app/stores is this writable mock; import it directly so
// `page.set` is typed (the real $app/stores `page` is a read-only Readable).
import { page } from "../../__mocks__/app-stores.js";
import { LibraryParams } from "@readmepls/types";

const { del, collectionCreate, invalidateAll, goto, retry, articleUpdate } =
  vi.hoisted(() => ({
    articleUpdate: vi.fn().mockResolvedValue({}),
    retry: vi.fn().mockResolvedValue(true),
    del: vi.fn().mockResolvedValue(undefined),
    collectionCreate: vi.fn().mockResolvedValue(undefined),
    invalidateAll: vi.fn(),
    goto: vi.fn(),
  }));

vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    authStore: { model: { id: "u1" } },
    filter: (s: string) => s,
    collection: (name: string) => ({
      subscribe: vi.fn().mockResolvedValue(() => {}),
      update: name === "articles" ? articleUpdate : vi.fn(),
      create: name === "collections" ? collectionCreate : vi.fn(),
      delete: vi.fn(),
      getFirstListItem: vi.fn(),
    }),
  }),
}));
vi.mock("$lib/article/delete.js", () => ({
  deleteArticle: (_pb: unknown, id: string) => del(id),
}));
vi.mock("$lib/article/retry.js", () => ({
  retryArticle: (_f: unknown, id: string) => retry(id),
}));
vi.mock("$app/navigation", () => ({
  goto,
  invalidateAll,
  invalidate: vi.fn(),
}));

import Library from "./+page.svelte";

const article = {
  id: "a1",
  url: "https://example.com/p",
  status: "unread",
  progress: 0,
  expand: {
    content: { extract_status: "ok", title: "Hello", ai_tags_json: [] },
  },
};
const data = {
  params: LibraryParams.parse({}),
  page: { items: [article], totalItems: 1, page: 1, perPage: 24 },
  manualTags: { a1: ["zebra"] } as Record<string, string[]>,
  facets: {
    tags: [],
    collections: [
      { id: "c1", name: "reading list", slug: "reading-list", count: 3 },
    ],
    options: { sources: [], languages: [], authors: [] },
  },
};
const basePageValue = {
  params: {},
  url: new URL("http://localhost/library"),
  route: { id: null },
  status: 200,
  error: null,
  data: { tier: "pro" },
  form: null,
  state: {},
};
beforeEach(() => {
  page.set(basePageValue as never);
  invalidateAll.mockClear();
  collectionCreate.mockClear();
  goto.mockClear();
});

async function deleteViaMenu() {
  await fireEvent.click(
    screen.getByRole("button", { name: "Article actions" }),
  );
  await fireEvent.click(
    await screen.findByRole("menuitem", { name: /delete/i }),
  );
  await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
}

describe("library page", () => {
  it("titles the page Library in the shared page header", () => {
    render(Library, { data } as never);
    expect(
      screen.getByRole("heading", { level: 1, name: "Library" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save a link" }),
    ).toBeInTheDocument();
  });

  it("renders articles from the load data", () => {
    render(Library, { data } as never);
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });

  it("deletes an article via PocketBase when confirmed", async () => {
    render(Library, { data } as never);
    await deleteViaMenu();
    await waitFor(() => expect(del).toHaveBeenCalledWith("a1"));
  });

  it("shows an error and keeps the article when delete fails", async () => {
    del.mockRejectedValueOnce(new Error("forbidden"));
    render(Library, { data } as never);
    await deleteViaMenu();
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Couldn't delete that. Try again.",
      ),
    );
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });

  it("shows an error when archive fails", async () => {
    articleUpdate.mockRejectedValueOnce(new Error("forbidden"));
    render(Library, { data } as never);
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^Archive$/ }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Couldn't archive that. Try again.",
      ),
    );
    expect(invalidateAll).not.toHaveBeenCalled();
  });

  it("manages collections from within the filter drawer", async () => {
    render(Library, { data } as never);
    await fireEvent.click(screen.getByRole("button", { name: /^filters/i }));
    // The collections filter fieldset and the CollectionsPanel management section
    // both render inside the drawer — this is the CollectionsPanel management row.
    const drawer = within(screen.getByRole("dialog"));
    expect(drawer.getByRole("link", { name: /reading list/i })).toHaveAttribute(
      "href",
      "/collections/reading-list",
    );

    await fireEvent.click(
      drawer.getByRole("button", { name: /new collection/i }),
    );
    const input = drawer.getByLabelText(/new collection name/i);
    await fireEvent.input(input, { target: { value: "later reads" } });
    await fireEvent.click(drawer.getByRole("button", { name: /^create$/i }));

    await waitFor(() =>
      expect(collectionCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          user: "u1",
          name: "later reads",
          slug: "later-reads",
        }),
      ),
    );
    await waitFor(() => expect(invalidateAll).toHaveBeenCalled());
  });

  it("shows an error instead of throwing when creating a collection fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("boom");
    collectionCreate.mockRejectedValueOnce(boom);
    render(Library, { data } as never);
    await fireEvent.click(screen.getByRole("button", { name: /^filters/i }));
    const drawer = within(screen.getByRole("dialog"));
    await fireEvent.click(
      drawer.getByRole("button", { name: /new collection/i }),
    );
    await fireEvent.input(drawer.getByLabelText(/new collection name/i), {
      target: { value: "later reads" },
    });
    await fireEvent.click(drawer.getByRole("button", { name: /^create$/i }));
    await waitFor(() =>
      expect(screen.getAllByText(/couldn't create it/i).length).toBeGreaterThan(
        0,
      ),
    );
    expect(error).toHaveBeenCalledWith("createCollection failed", boom);
    error.mockRestore();
  });

  it("hides the pager when everything fits on one page", () => {
    render(Library, { data } as never);
    expect(
      screen.queryByRole("navigation", { name: "library pagination" }),
    ).not.toBeInTheDocument();
  });

  it("renders the pager and advances to the next page", async () => {
    const multiPageData = {
      ...data,
      page: { items: [article], totalItems: 48, page: 1, perPage: 24 },
    };
    render(Library, { data: multiPageData } as never);
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();

    await fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(goto).toHaveBeenCalledWith("/library?page=2", expect.anything());
  });

  it("has no collections section or folder strip", () => {
    render(Library, { data } as never);
    expect(screen.queryByRole("heading", { name: /collections/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /reading list/i })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /new collection/i }),
    ).toBeNull();
  });

  it("gives each card its article's manual tags", () => {
    render(Library, { data } as never);
    expect(screen.getByText("zebra")).toBeInTheDocument();
  });

  it("a failed card's Retry calls retryArticle with the article id", async () => {
    const failed = {
      ...article,
      expand: {
        content: {
          extract_status: "failed",
          title: "Broken",
          failure_reason: "timed out",
          ai_tags_json: [],
        },
      },
    };
    render(Library, {
      data: { ...data, page: { ...data.page, items: [failed] } },
    } as never);
    await fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(retry).toHaveBeenCalledWith("a1");
  });

  it("explains an empty result set and clears filters", async () => {
    render(Library, {
      data: {
        ...data,
        params: { ...data.params, read: ["unread"] },
        page: { ...data.page, items: [], totalItems: 0 },
      },
    } as never);
    expect(
      screen.getByText("Nothing matches those filters"),
    ).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole("button", { name: "Clear filters" }),
    );
    expect(goto).toHaveBeenCalled();
  });

  it("invites the first save when the library is empty", () => {
    render(Library, {
      data: {
        ...data,
        page: { ...data.page, items: [], totalItems: 0 },
      },
    } as never);
    expect(screen.getByText("Nothing saved yet")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Save a link" }).length,
    ).toBeGreaterThan(1);
  });
});
