import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/svelte";
import type { ReadingStats as Stats } from "@readmepls/types";
import ReadingStats from "./ReadingStats.svelte";

const full: Stats = {
  saved: 41,
  started: 5,
  finished: 12,
  minutes: 1340,
  finishedPercent: 29,
  thisWeek: { saved: 4, finished: 3, minutes: 45 },
  lastWeek: { saved: 2, finished: 1, minutes: 9 },
  longestRead: { articleId: "a1", title: "Navier–Stokes", minutes: 36 },
  topSites: [{ id: "s1", name: "Example", count: 9 }],
  topTags: [{ id: "t1", name: "physics", count: 6 }],
};
const fetchMock = vi.fn();
const answer = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const tile = async (label: string) =>
  (await screen.findByText(label)).closest("div")!;

describe("ReadingStats", () => {
  it("asks for the reader's own time zone", async () => {
    fetchMock.mockResolvedValue(answer(full));
    render(ReadingStats);
    await tile("Finished");
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/stats?tz=${encodeURIComponent(tz)}`,
    );
  });

  it("shows each total with this week and last", async () => {
    fetchMock.mockResolvedValue(answer(full));
    render(ReadingStats);
    const finished = within(await tile("Finished"));
    expect(finished.getByText("12")).toBeInTheDocument();
    // Two halves, so a narrow tile wraps between the weeks, not inside one.
    expect(finished.getByText("3 this week,")).toHaveClass("whitespace-nowrap");
    expect(finished.getByText("1 last week")).toHaveClass("whitespace-nowrap");
    expect(
      within(await tile("Minutes read")).getByText("1,340"),
    ).toBeInTheDocument();
    expect(within(await tile("Saved")).getByText("41")).toBeInTheDocument();
    // No date for "started", so it claims nothing about a week.
    expect((await tile("Started")).textContent).not.toMatch(/week/);
  });

  it("links the longest read, sites and tags to where they live", async () => {
    fetchMock.mockResolvedValue(answer(full));
    render(ReadingStats);
    expect(
      await screen.findByText("You finished 29% of what you saved."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Navier–Stokes/ })).toHaveAttribute(
      "href",
      "/read/a1",
    );
    expect(screen.getByRole("link", { name: /Example/ })).toHaveAttribute(
      "href",
      "/library?source=s1",
    );
    expect(screen.getByRole("link", { name: /physics/ })).toHaveAttribute(
      "href",
      "/library?tag=t1",
    );
  });

  it("leaves out what there is nothing to say about", async () => {
    fetchMock.mockResolvedValue(
      answer({ ...full, longestRead: null, topSites: [], topTags: [] }),
    );
    render(ReadingStats);
    await tile("Finished");
    for (const name of ["Longest read", "Top sites", "Top tags"])
      expect(screen.queryByText(name)).toBeNull();
  });

  it("invites a first save instead of a wall of zeroes", async () => {
    fetchMock.mockResolvedValue(answer({ ...full, saved: 0 }));
    render(ReadingStats);
    expect(
      await screen.findByText("Save something to see your reading here."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Finished")).toBeNull();
  });

  it("shows it's loading, then offers a retry when it fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock
      .mockResolvedValueOnce(answer({}, 500))
      .mockResolvedValueOnce(answer(full));
    render(ReadingStats);
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load your reading stats.",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Finished")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    error.mockRestore();
  });

  it("treats an unexpected answer as a failure, not as numbers", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(answer({ saved: "lots" }));
    render(ReadingStats);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    error.mockRestore();
  });
});
