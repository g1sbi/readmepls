import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/svelte";
// The vitest alias for $app/stores is this writable mock; import it directly so
// `page.set` is typed (the real $app/stores `page` is a read-only Readable).
import { page } from "../../__mocks__/app-stores.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ArticleCard from "./ArticleCard.svelte";

const membership = vi.hoisted(() => ({
  loadMembership: vi.fn(async () => new Set<string>()),
}));
vi.mock("$lib/collections/membership.js", () => membership);

const article = (content: unknown, extra: Record<string, unknown> = {}) => ({
  id: "a1",
  url: "https://example.com/p",
  expand: content ? { content } : undefined,
  ...extra,
});

const ready = () =>
  article({ extract_status: "ok", title: "Hello", ai_tags_json: ["ai"] });

const basePageValue = {
  params: {} as Record<string, string>,
  url: new URL("http://localhost/"),
  route: { id: null as string | null },
  status: 200,
  error: null,
  data: {} as Record<string, unknown>,
  form: null,
  state: {} as Record<string, unknown>,
};

// Default to pro so tag/action assertions are unaffected by tiering.
beforeEach(() => page.set({ ...basePageValue, data: { tier: "pro" } }));

describe("ArticleCard", () => {
  it("links the whole card to the reader when ready", () => {
    render(ArticleCard, { article: ready() });
    const link = screen.getByRole("link", { name: /hello/i });
    expect(link).toHaveAttribute("href", "/read/a1");
    expect(screen.getByText("ai")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /read/i }),
    ).not.toBeInTheDocument();
  });

  it("shows a processing indicator when not yet extracted", () => {
    render(ArticleCard, { article: article(null) });
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.getByText("Saving…")).toBeInTheDocument();
  });

  it("shows the reason and a retry button when failed", async () => {
    const onRetry = vi.fn();
    render(ArticleCard, {
      article: article({
        extract_status: "failed",
        title: "X",
        failure_reason: "boom",
      }),
      onRetry,
    });
    expect(screen.getByText("Boom.")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledWith("a1");
  });

  it("renders no actions menu when no handlers are provided", () => {
    render(ArticleCard, { article: ready() });
    expect(
      screen.queryByRole("button", { name: "Article actions" }),
    ).not.toBeInTheDocument();
  });

  it("adds the article to a collection from the menu", async () => {
    const onAddToCollection = vi.fn();
    render(ArticleCard, {
      article: ready(),
      collections: [{ id: "c1", name: "Read later" }],
      onAddToCollection,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("menuitem", { name: /read later/i }),
      ).toBeInTheDocument(),
    );
    await fireEvent.click(
      screen.getByRole("menuitem", { name: /read later/i }),
    );
    expect(onAddToCollection).toHaveBeenCalledWith("a1", "c1");
  });

  it("checks the collections the article is already in, fetched when the menu opens", async () => {
    membership.loadMembership.mockReset();
    membership.loadMembership.mockResolvedValue(new Set(["c1"]));
    const onAddToCollection = vi.fn();
    render(ArticleCard, {
      article: ready(),
      collections: [
        { id: "c1", name: "Read later" },
        { id: "c2", name: "Physics" },
      ],
      onAddToCollection,
    });
    expect(membership.loadMembership).not.toHaveBeenCalled();
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("menuitem", { name: /read later/i }),
      ).toHaveTextContent("Already added"),
    );
    expect(membership.loadMembership).toHaveBeenCalledWith(
      expect.anything(),
      "a1",
    );
    await fireEvent.click(
      screen.getByRole("menuitem", { name: /read later/i }),
    );
    expect(onAddToCollection).not.toHaveBeenCalled();
  });

  it("still adds when membership can't be loaded", async () => {
    membership.loadMembership.mockReset();
    membership.loadMembership.mockResolvedValue(new Set());
    const onAddToCollection = vi.fn();
    render(ArticleCard, {
      article: ready(),
      collections: [{ id: "c1", name: "Read later" }],
      onAddToCollection,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    const item = await screen.findByRole("menuitem", { name: /read later/i });
    expect(item).not.toHaveTextContent("Already added");
    await fireEvent.click(item);
    expect(onAddToCollection).toHaveBeenCalledWith("a1", "c1");
  });

  it("shows an empty hint when there are no collections", async () => {
    render(ArticleCard, {
      article: ready(),
      collections: [],
      onAddToCollection: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await waitFor(() =>
      expect(screen.getByText(/no collections yet/i)).toBeInTheDocument(),
    );
  });

  it("archives an unarchived article from the menu", async () => {
    const onArchive = vi.fn();
    render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { status: "unread" },
      ),
      onArchive,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /^archive$/i }),
    );
    expect(onArchive).toHaveBeenCalledWith("a1");
  });

  it("offers unarchive for an archived article", async () => {
    const onUnarchive = vi.fn();
    render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { status: "archived" },
      ),
      onUnarchive,
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /unarchive/i }),
    );
    expect(onUnarchive).toHaveBeenCalledWith("a1");
  });

  it("deletes via the menu after confirming", async () => {
    const onDelete = vi.fn();
    render(ArticleCard, { article: ready(), onDelete });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /delete/i }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(
          "“Hello”, its highlights and any share link will be deleted. This can't be undone.",
        ),
      ).toBeInTheDocument(),
    );
    await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith("a1");
  });

  it("opens the original article in a new tab from the menu", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    render(ArticleCard, { article: ready(), onDelete: vi.fn() });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /open original/i }),
    );
    expect(openSpy).toHaveBeenCalledWith(
      "https://example.com/p",
      "_blank",
      "noopener,noreferrer",
    );
    openSpy.mockRestore();
  });

  it("does not open a non-http url from the menu", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { url: "javascript:alert(1)" },
      ),
      onDelete: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: /open original/i }),
    );
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it("shows the URL without its scheme as the title while processing", () => {
    render(ArticleCard, {
      article: {
        id: "a2",
        url: "https://example.com/some/long/path",
        expand: undefined,
      },
    });
    expect(
      screen.getByRole("heading", { name: "example.com/some/long/path" }),
    ).toBeInTheDocument();
  });

  it("hides AI tags for a standard-tier viewer even when content has them", () => {
    page.set({ ...basePageValue, data: { tier: "standard" } });
    render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "Hello",
        ai_tags_json: ["ai", "ml"],
      }),
    });
    expect(screen.queryByText("ai")).not.toBeInTheDocument();
    expect(screen.queryByText("ml")).not.toBeInTheDocument();
  });

  it("shows AI tags for a pro-tier viewer as a #tag line", () => {
    page.set({ ...basePageValue, data: { tier: "pro" } });
    const { container } = render(ArticleCard, { article: ready() });
    expect(screen.getByText("ai")).toBeInTheDocument();
    expect(container.querySelector('[data-slot="tag-line"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="badge"]')).toBeNull();
  });

  it("caps the card's tags at three, then +N", () => {
    page.set({ ...basePageValue, data: { tier: "pro" } });
    render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "Hello",
        ai_tags_json: ["a", "b", "c", "d", "e"],
      }),
    });
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("shows no progress line for an unread article", () => {
    const { container } = render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { progress: 0 },
      ),
    });
    expect(container.querySelector('[data-slot="progress"]')).toBeNull();
  });

  it("keeps the menu trigger visible without hover on every pointer", () => {
    const { container } = render(ArticleCard, {
      article: ready(),
      onDelete: vi.fn(),
    });
    const trigger = screen.getByRole("button", { name: "Article actions" });
    expect(trigger.className).not.toMatch(/opacity-0/);
    const src = readFileSync(
      resolve(import.meta.dirname, "ArticleCard.svelte"),
      "utf8",
    );
    // No hover-only affordance: no rule hides the trigger, no :global
    // restyling of TagLine internals.
    expect(src).not.toMatch(/opacity:\s*0/);
    expect(src).not.toMatch(/:hover/);
    expect(src).not.toMatch(/:global/);
    expect(
      container
        .querySelector('[data-slot="tag-line"]')
        ?.getAttribute("data-size"),
    ).toBe("meta");
  });

  it("shows read time, saved date and tags in one meta line", () => {
    const { container } = render(ArticleCard, {
      article: article(
        {
          extract_status: "ok",
          title: "Hello",
          ai_tags_json: [],
          read_time: 6,
        },
        { created: "2026-11-02 10:00:00.000Z" },
      ),
      manualTags: ["optics"],
    });
    const meta = container.querySelector('[data-slot="card-meta"]');
    expect(meta).not.toBeNull();
    const m = within(meta as HTMLElement);
    expect(m.getByText("6 min read")).toBeInTheDocument();
    expect(m.getByText(/^Saved Nov 2/)).toBeInTheDocument();
    expect(m.getByText("optics")).toBeInTheDocument();
    // Facts are separated by a column gap, never a " · " separator.
    expect(meta?.textContent).not.toContain("·");
  });

  it("shows the excerpt when the content has one", () => {
    render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "Hello",
        excerpt: "Light bends as it crosses.",
      }),
    });
    const ex = screen.getByText("Light bends as it crosses.");
    expect(ex.className).toContain("line-clamp-2");
  });

  it("shows Read instead of a progress line once finished", () => {
    const { container } = render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { progress: 0.99 },
      ),
    });
    const meta = container.querySelector('[data-slot="card-meta"]')!;
    expect(meta.firstElementChild?.textContent).toBe("Read");
    expect(container.querySelector('[data-slot="progress"]')).toBeNull();
  });

  it("shows a determinate progress line while reading", () => {
    const { container } = render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Hello", ai_tags_json: [] },
        { progress: 0.4 },
      ),
    });
    const bar = container.querySelector('[data-slot="progress"]');
    expect(bar).not.toBeNull();
    expect(bar?.getAttribute("data-state")).not.toBe("indeterminate");
    expect(
      bar
        ?.querySelector('[data-slot="progress-indicator"]')
        ?.getAttribute("style"),
    ).toContain("translateX(-60%)");
    expect(screen.queryByText("Read")).toBeNull();
  });

  it("shows an indeterminate line and no link while processing", () => {
    const { container } = render(ArticleCard, {
      article: article(null, { progress: 0.5 }),
      onDelete: vi.fn(),
    });
    const bar = container.querySelector('[data-slot="progress"]');
    expect(bar?.getAttribute("data-state")).toBe("indeterminate");
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBe(2);
    expect(
      screen.getByRole("button", { name: "Article actions" }),
    ).toBeInTheDocument();
  });

  it("failed cards open the reader and offer a small Retry", async () => {
    const onRetry = vi.fn();
    render(ArticleCard, {
      article: article({
        extract_status: "failed",
        title: "Broken",
        failure_reason: "The site blocked the request.",
      }),
      onRetry,
    });
    const link = screen.getByRole("link", { name: "Broken" });
    expect(link).toHaveAttribute("href", "/read/a1");
    expect(
      screen.getByText("The site blocked the request."),
    ).toBeInTheDocument();
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry.getAttribute("data-slot")).toBe("button");
    expect(retry.className).toContain("h-9"); // size="sm"
    expect(link.contains(retry)).toBe(false);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    retry.dispatchEvent(click);
    expect(onRetry).toHaveBeenCalledWith("a1");
  });

  it("shows a worker failure reason in sentence case", () => {
    render(ArticleCard, {
      article: article({
        extract_status: "failed",
        title: "Broken",
        failure_reason: "no transcript",
      }),
    });
    expect(screen.getByText("No transcript.")).toBeInTheDocument();
  });

  it("falls back to a stock failure reason", () => {
    render(ArticleCard, {
      article: article({ extract_status: "failed", title: "Broken" }),
    });
    expect(screen.getByText("Couldn't save this page.")).toBeInTheDocument();
  });

  it("partial cards open the reader and show a Partial note without inline Retry", () => {
    const { container } = render(ArticleCard, {
      article: article({ extract_status: "partial", title: "Half" }),
      onRetry: vi.fn(),
    });
    expect(screen.getByRole("link", { name: "Half" })).toHaveAttribute(
      "href",
      "/read/a1",
    );
    const meta = container.querySelector('[data-slot="card-meta"]')!;
    expect(meta.firstElementChild?.textContent).toBe("Partial");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("offers Retry in the menu for partial and failed cards", async () => {
    const onRetry = vi.fn();
    render(ArticleCard, {
      article: article({ extract_status: "partial", title: "Half" }),
      onRetry,
      onDelete: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await fireEvent.click(
      await screen.findByRole("menuitem", { name: "Retry" }),
    );
    expect(onRetry).toHaveBeenCalledWith("a1");
  });

  it("does not offer Retry in the menu for ready cards", async () => {
    render(ArticleCard, {
      article: ready(),
      onRetry: vi.fn(),
      onDelete: vi.fn(),
    });
    await fireEvent.click(
      screen.getByRole("button", { name: "Article actions" }),
    );
    await screen.findByRole("menuitem", { name: "Delete" });
    expect(screen.queryByRole("menuitem", { name: "Retry" })).toBeNull();
  });

  it("marks archived cards: transparent surface, Archived leads the meta", () => {
    const { container } = render(ArticleCard, {
      article: article(
        { extract_status: "ok", title: "Old", ai_tags_json: [] },
        { status: "archived" },
      ),
    });
    const card = container.querySelector('[data-slot="card"]')!;
    expect(card.className).toContain("bg-transparent");
    const meta = container.querySelector('[data-slot="card-meta"]')!;
    expect(meta.firstElementChild?.textContent).toBe("Archived");
  });

  it("merges manual and AI tags for Pro", () => {
    render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "Hello",
        ai_tags_json: ["optics", "light"],
      }),
      manualTags: ["Optics"],
    });
    expect(screen.getAllByText("Optics")).toHaveLength(1);
    expect(screen.queryByText("optics")).toBeNull();
    expect(screen.getAllByText("light")).toHaveLength(1);
  });

  it("shows manual tags for a standard-tier viewer", () => {
    page.set({ ...basePageValue, data: { tier: "standard" } });
    render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "Hello",
        ai_tags_json: ["ai"],
      }),
      manualTags: ["mine"],
    });
    expect(screen.getByText("mine")).toBeInTheDocument();
    expect(screen.queryByText("ai")).toBeNull();
  });

  it("falls back to the URL when there is no title", () => {
    render(ArticleCard, {
      article: article({ extract_status: "ok", ai_tags_json: [] }),
    });
    expect(
      screen.getByRole("heading", { name: "https://example.com/p" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "https://example.com/p" }),
    ).toBeInTheDocument();
  });

  it("keeps the link, Retry and menu in that tab order", () => {
    const { container } = render(ArticleCard, {
      article: article({ extract_status: "failed", title: "Broken" }),
      onRetry: vi.fn(),
      onDelete: vi.fn(),
    });
    const focusables = Array.from(
      container.querySelectorAll<HTMLElement>("a[href], button"),
    ).filter((el) => el.tabIndex >= 0);
    expect(
      focusables.map(
        (el) => el.getAttribute("aria-label") ?? el.textContent?.trim(),
      ),
    ).toEqual(["Broken", "Retry", "Article actions"]);
  });

  it("does not overflow with a 200-char title and a 60-char hostname", () => {
    const host = `${"a".repeat(56)}.com`;
    const { container } = render(ArticleCard, {
      article: article({
        extract_status: "ok",
        title: "x".repeat(200),
        canonical_url: `https://${host}/x`,
      }),
    });
    const title = screen.getByRole("heading");
    expect(title.className).toContain("line-clamp-3");
    expect(title.className).toContain("[overflow-wrap:anywhere]");
    const source = container.querySelector('[data-slot="card-source"]');
    expect(source?.className).toContain("min-w-0");
  });

  it("rings the whole card when its link has keyboard focus", () => {
    // The overlay sits inside an overflow-hidden card, so an outline on the
    // link itself would be clipped; the ring belongs on the card.
    const { container } = render(ArticleCard, { article: ready() });
    const card = container.querySelector('[data-slot="card"]')!;
    expect(card.className).toContain(
      "has-[.card-link:focus-visible]:ring-ring",
    );
  });
});
