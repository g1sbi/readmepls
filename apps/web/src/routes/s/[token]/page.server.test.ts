import { describe, it, expect, vi, beforeEach } from "vitest";

const getOne = vi.fn();
const getFirstListItem = vi.fn();
const getFullList = vi.fn();
const servicePb = vi.fn();

vi.mock("$lib/server/pb.js", () => ({
  servicePb: (...a: unknown[]) => servicePb(...a),
}));

import { load } from "./+page.server.js";

const TOKEN = "k7Qm2xVb9pLrWz3nHd8TfA";
const notFound = Object.assign(new Error("not found"), { status: 404 });

let share: Record<string, unknown>;
let article: Record<string, unknown>;
let content: Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.SELF_HOSTED;
  process.env.ORIGIN = "https://readmepls.test/";
  share = {
    id: "s1",
    token: TOKEN,
    user: "u1",
    article: "a1",
    include_highlights: true,
    include_notes: true,
  };
  article = {
    id: "a1",
    user: "u1",
    is_private: false,
    content: "c1",
    url: "https://example.com/post",
    content_html: "SECRET",
  };
  content = {
    id: "c1",
    extract_status: "ok",
    title: "Title",
    site_name: "Example",
    read_time: 8,
    excerpt: "A short excerpt.",
    hero_image: "https://example.com/h.png",
    content_html: "SECRET",
    content_text: "SECRET",
  };
  getFirstListItem.mockImplementation(async () => share);
  getOne.mockImplementation(async (id: string) => {
    if (id === "a1") return article;
    if (id === "c1") return content;
    throw notFound;
  });
  getFullList.mockResolvedValue([
    { article: "a1", user: "u1", text: "Quote", note: "Mine", start_offset: 1 },
  ]);
  servicePb.mockResolvedValue({
    filter: (s: string) => s,
    collection: () => ({ getOne, getFirstListItem, getFullList }),
  });
});

const setHeaders = vi.fn();
// load either throws (404) or returns data; it never returns void here.
type Loaded = Exclude<Awaited<ReturnType<typeof load>>, void>;
const run = async (token = TOKEN): Promise<Loaded> =>
  (await load({
    params: { token },
    setHeaders,
    url: new URL(`https://fallback.test/s/${token}`),
  } as never)) as Loaded;

describe("share page load", () => {
  it("is never cached by shared caches, since the layout carries the visitor's data", async () => {
    await run();
    expect(setHeaders).toHaveBeenCalledWith({
      "cache-control": "private, no-store",
    });
  });

  it("falls back to the request origin for og:url and the default image", async () => {
    delete process.env.ORIGIN;
    content.hero_image = null;
    const r = (await run()) as { ogUrl: string; ogImage: string };
    expect(r.ogUrl).toBe(`https://fallback.test/s/${TOKEN}`);
    expect(r.ogImage).toBe("https://fallback.test/og-default.png");
  });

  it("404s a malformed token without touching PocketBase", async () => {
    for (const bad of [
      'a"b',
      "x || true",
      "short",
      "has space in it padded!!",
    ]) {
      await expect(run(bad)).rejects.toMatchObject({ status: 404 });
    }
    expect(servicePb).not.toHaveBeenCalled();
  });

  it("404s a missing share", async () => {
    getFirstListItem.mockRejectedValue(notFound);
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("404s a private article", async () => {
    article.is_private = true;
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("404s an article that has no content", async () => {
    article.content = "";
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("404s when the content record is gone", async () => {
    getOne.mockImplementation(async (id: string) => {
      if (id === "a1") return article;
      throw notFound;
    });
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("404s once re-extraction has failed", async () => {
    content.extract_status = "failed";
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("404s malformed records instead of leaking a validation error", async () => {
    article.url = 5;
    await expect(run()).rejects.toMatchObject({ status: 404 });
  });

  it("does not hide a PocketBase outage behind a 404", async () => {
    getFirstListItem.mockRejectedValue(new Error("connection refused"));
    await expect(run()).rejects.toThrow("connection refused");
  });

  it("serves a partial extraction", async () => {
    content.extract_status = "partial";
    await expect(run()).resolves.toBeTruthy();
  });

  it("returns exactly the public data, with the DTO's keys only", async () => {
    const data = await run();
    expect(Object.keys(data).sort()).toEqual([
      "card",
      "description",
      "ogImage",
      "ogUrl",
      "selfHosted",
    ]);
    expect(Object.keys(data.card).sort()).toEqual([
      "excerpt",
      "heroImage",
      "highlights",
      "originalUrl",
      "readTime",
      "siteName",
      "sourceHost",
      "title",
    ]);
    expect(JSON.stringify(data)).not.toContain("SECRET");
    expect(JSON.stringify(data)).not.toContain("u1");
    expect(data.ogUrl).toBe(`https://readmepls.test/s/${TOKEN}`);
    expect(data.selfHosted).toBe(false);
    expect(data.card.highlights).toEqual([{ text: "Quote", note: "Mine" }]);
  });

  it("reads the share owner's highlights for this article only", async () => {
    await run();
    expect(getFullList).toHaveBeenCalledWith(
      expect.objectContaining({ filter: "article = {:a} && user = {:u}" }),
    );
  });

  it("uses the hero image, else the absolute default image", async () => {
    expect((await run()).ogImage).toBe("https://example.com/h.png");
    content.hero_image = "";
    expect((await run()).ogImage).toBe("https://readmepls.test/og-default.png");
    content.hero_image = "javascript:alert(1)";
    expect((await run()).ogImage).toBe("https://readmepls.test/og-default.png");
  });

  it("trims the preview description to 200 characters", async () => {
    content.excerpt = "word ".repeat(100);
    const { description } = await run();
    expect(description.length).toBeLessThanOrEqual(200);
    expect(description.length).toBeGreaterThan(0);
  });

  it("omits highlights when the share excludes them", async () => {
    share.include_highlights = false;
    expect((await run()).card.highlights).toEqual([]);
    expect(getFullList).not.toHaveBeenCalled();
  });

  it("reports self-hosted deployments", async () => {
    process.env.SELF_HOSTED = "true";
    expect((await run()).selfHosted).toBe(true);
  });
});
