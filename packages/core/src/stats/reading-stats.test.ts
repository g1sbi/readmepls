import { describe, it, expect } from "vitest";
import {
  computeReadingStats,
  type StatsArticle,
  type StatsInput,
} from "./reading-stats.js";

// Wednesday 2026-12-16, 12:00 UTC. The week began Monday the 14th.
const NOW = new Date("2026-12-16T12:00:00Z");

const article = (over: Partial<StatsArticle> = {}): StatsArticle => ({
  id: "a",
  created: "2026-01-01 10:00:00.000Z",
  progress: 0,
  finishedAt: "",
  title: "A",
  minutes: 10,
  source: null,
  ...over,
});
const stats = (input: Partial<StatsInput>, timeZone = "UTC") =>
  computeReadingStats({ articles: [], tags: [], ...input }, NOW, timeZone);

describe("computeReadingStats", () => {
  it("is all zeroes for an empty library", () => {
    expect(stats({})).toEqual({
      saved: 0,
      started: 0,
      finished: 0,
      minutes: 0,
      finishedPercent: 0,
      thisWeek: { saved: 0, finished: 0, minutes: 0 },
      lastWeek: { saved: 0, finished: 0, minutes: 0 },
      longestRead: null,
      topSites: [],
      topTags: [],
    });
  });

  it("counts saved, started and finished, and the minutes of finished ones only", () => {
    const s = stats({
      articles: [
        article({ progress: 0 }),
        article({ progress: 0.02 }), // at the threshold: not started yet
        article({ progress: 0.5 }),
        article({ progress: 1, finishedAt: "2026-02-01 10:00:00.000Z" }),
      ],
    });
    expect(s).toMatchObject({
      saved: 4,
      started: 1,
      finished: 1,
      minutes: 10,
      finishedPercent: 25,
    });
  });

  it("still counts a finished article while it is being reread", () => {
    const s = stats({
      articles: [
        article({ progress: 0.3, finishedAt: "2026-02-01 10:00:00.000Z" }),
      ],
    });
    expect(s).toMatchObject({ started: 0, finished: 1 });
  });

  it("splits this week from last week at Monday midnight", () => {
    const done = (finishedAt: string) => article({ finishedAt });
    const s = stats({
      articles: [
        done("2026-12-14 00:00:00.000Z"), // Monday: this week
        done("2026-12-13 23:59:59.000Z"), // Sunday: last week
        done("2026-12-07 00:00:00.000Z"), // the Monday before: last week
        done("2026-12-06 23:59:59.000Z"), // older
        article({ created: "2026-12-15 09:00:00.000Z" }),
      ],
    });
    expect(s.thisWeek).toEqual({ saved: 1, finished: 1, minutes: 10 });
    expect(s.lastWeek).toEqual({ saved: 0, finished: 2, minutes: 20 });
  });

  it("uses the reader's own week, not UTC's", () => {
    // Sunday 23:30 UTC is already Monday in Rome, and still Sunday in New York.
    const articles = [article({ finishedAt: "2026-12-13 23:30:00.000Z" })];
    expect(stats({ articles }, "Europe/Rome").thisWeek.finished).toBe(1);
    expect(stats({ articles }, "America/New_York").thisWeek.finished).toBe(0);
    expect(stats({ articles }, "America/New_York").lastWeek.finished).toBe(1);
  });

  it("names the longest finished read, never an unfinished one", () => {
    const s = stats({
      articles: [
        article({ id: "long-unread", minutes: 90 }),
        article({
          id: "b",
          title: "Long",
          minutes: 40,
          finishedAt: "2026-02-01 10:00:00.000Z",
        }),
        article({ id: "c", finishedAt: "2026-02-01 10:00:00.000Z" }),
      ],
    });
    expect(s.longestRead).toEqual({
      articleId: "b",
      title: "Long",
      minutes: 40,
    });
  });

  it("claims no longest read when nothing finished has a length", () => {
    const s = stats({
      articles: [
        article({ minutes: 0, finishedAt: "2026-02-01 10:00:00.000Z" }),
      ],
    });
    expect(s.longestRead).toBeNull();
    expect(s.finished).toBe(1);
  });

  it("ranks the top five sites and tags, ties by name", () => {
    const site = (id: string) => ({ id, name: `${id}.org` });
    const s = stats({
      articles: ["b", "a", "c", "c", "d", "e", "f"].map((id) =>
        article({ source: site(id) }),
      ),
      tags: ["space", "physics", "space"].map((name) => ({ id: name, name })),
    });
    expect(s.topSites.map((x) => [x.id, x.count])).toEqual([
      ["c", 2],
      ["a", 1],
      ["b", 1],
      ["d", 1],
      ["e", 1],
    ]);
    expect(s.topTags).toEqual([
      { id: "space", name: "space", count: 2 },
      { id: "physics", name: "physics", count: 1 },
    ]);
  });
});
