import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/svelte";

const { loadHighlightPage } = vi.hoisted(() => ({
  loadHighlightPage: vi.fn(),
}));
vi.mock("$lib/pb.js", () => ({ browserPb: () => ({}) }));
vi.mock("$lib/highlight/list.js", () => ({ loadHighlightPage }));

import Page from "./+page.svelte";

const entry = (id: string, over: Record<string, unknown> = {}) => ({
  highlight: {
    id,
    user: "u1",
    article: "a1",
    text: `passage ${id}`,
    prefix: "",
    suffix: "",
    startOffset: 0,
    endOffset: 0,
    color: "amber",
    note: "",
    created: "2020-12-16 12:00:00.000Z",
    ...over,
  },
  title: "Navier–Stokes",
  site: "Wikipedia",
});
const page = (entries: unknown[], total = entries.length, more = false) => ({
  entries,
  total,
  more,
});

beforeEach(() => loadHighlightPage.mockReset());

describe("/highlights", () => {
  it("shows each highlight with its note and article, linked to its spot", async () => {
    loadHighlightPage.mockResolvedValue(
      page([entry("h1", { note: "compare with Euler" })]),
    );
    render(Page);
    const link = await screen.findByRole("link", { name: /passage h1/ });
    expect(link).toHaveAttribute("href", "/read/a1?highlight=h1");
    expect(within(link).getByText("compare with Euler")).toBeInTheDocument();
    expect(link).toHaveTextContent("Navier–Stokes");
    expect(link).toHaveTextContent("Wikipedia");
    expect(link).toHaveTextContent("Dec 16, 2020");
    expect(screen.getByText("1 highlight")).toBeInTheDocument();
  });

  it("says how to make one when there are none", async () => {
    loadHighlightPage.mockResolvedValue(page([]));
    render(Page);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(
      await screen.findByText(
        "No highlights yet. Select any text in an article to make one.",
      ),
    ).toBeInTheDocument();
  });

  it("shows more on request, never repeating one that moved down a page", async () => {
    loadHighlightPage
      .mockResolvedValueOnce(page([entry("h1"), entry("h2")], 3, true))
      // A highlight made meanwhile pushed h2 onto the second page.
      .mockResolvedValueOnce(page([entry("h2"), entry("h3")], 4, false));
    render(Page);
    await fireEvent.click(
      await screen.findByRole("button", { name: "Show more" }),
    );
    expect(await screen.findByText("passage h3")).toBeInTheDocument();
    expect(screen.getAllByText("passage h2")).toHaveLength(1);
    expect(loadHighlightPage).toHaveBeenLastCalledWith(expect.anything(), 2);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("offers a retry when the first load fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    loadHighlightPage
      .mockRejectedValueOnce(new Error("500"))
      .mockResolvedValueOnce(page([entry("h1")]));
    render(Page);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load your highlights.",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("passage h1")).toBeInTheDocument();
    error.mockRestore();
  });

  it("keeps the list and retries the same page when showing more fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    loadHighlightPage
      .mockResolvedValueOnce(page([entry("h1")], 2, true))
      .mockRejectedValueOnce(new Error("500"))
      .mockResolvedValueOnce(page([entry("h2")], 2, false));
    render(Page);
    await fireEvent.click(
      await screen.findByRole("button", { name: "Show more" }),
    );
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("passage h1")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("passage h2")).toBeInTheDocument();
    expect(loadHighlightPage).toHaveBeenLastCalledWith(expect.anything(), 2);
    error.mockRestore();
  });
});
