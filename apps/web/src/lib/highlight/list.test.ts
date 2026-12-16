import { describe, it, expect, vi } from "vitest";
import { loadHighlightPage, HIGHLIGHTS_PER_PAGE } from "./list.js";

const record = (over: Record<string, unknown> = {}) => ({
  id: "h1",
  user: "u1",
  article: "a1",
  text: "a passage",
  color: "amber",
  note: "",
  created: "2026-12-16 10:00:00.000Z",
  expand: {
    article: {
      id: "a1",
      url: "https://example.org/a",
      expand: {
        content: {
          title: "Navier–Stokes",
          expand: { source: { name: "Wikipedia", host: "en.wikipedia.org" } },
        },
      },
    },
  },
  ...over,
});
const fakePb = (page: Record<string, unknown>) => {
  const getList = vi.fn().mockResolvedValue(page);
  return { pb: { collection: () => ({ getList }) } as never, getList };
};

describe("loadHighlightPage", () => {
  it("asks for the newest first, without article bodies", async () => {
    const { pb, getList } = fakePb({ items: [], totalItems: 0, totalPages: 0 });
    expect(await loadHighlightPage(pb, 2)).toEqual({
      entries: [],
      total: 0,
      more: false,
    });
    const [page, perPage, opts] = getList.mock.calls[0]!;
    expect([page, perPage]).toEqual([2, HIGHLIGHTS_PER_PAGE]);
    expect(opts.sort).toBe("-created,-id");
    expect(opts.expand).toBe("article.content.source");
    expect(opts.fields).not.toMatch(/content_html|content_text/);
  });

  it("names each highlight's article and site, and says if there's more", async () => {
    const { pb } = fakePb({ items: [record()], totalItems: 31, totalPages: 2 });
    const { entries, total, more } = await loadHighlightPage(pb, 1);
    expect(entries[0]).toMatchObject({
      highlight: { id: "h1", article: "a1", text: "a passage", color: "amber" },
      title: "Navier–Stokes",
      site: "Wikipedia",
    });
    expect([total, more]).toEqual([31, true]);
  });

  it("falls back to the address and host when the page had no title or site name", async () => {
    const bare = record({
      expand: { article: { id: "a1", url: "https://www.example.org/a" } },
    });
    const { pb } = fakePb({ items: [bare], totalItems: 1, totalPages: 1 });
    expect((await loadHighlightPage(pb, 1)).entries[0]).toMatchObject({
      title: "www.example.org/a",
      site: "www.example.org",
    });
  });
});
