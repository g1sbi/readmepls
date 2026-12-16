import type { RankedItem, ReadingStats, WeekStats } from "@readmepls/types";
import { STARTED_THRESHOLD } from "../library/progress.js";

export interface StatsArticle {
  id: string;
  /** PocketBase dates: "2026-12-16 10:00:00.000Z"; "" when never finished. */
  created: string;
  finishedAt: string;
  progress: number;
  title: string;
  minutes: number;
  source: { id: string; name: string } | null;
}

export interface StatsInput {
  articles: StatsArticle[];
  /** One entry per tag on an article, repeats included. */
  tags: { id: string; name: string }[];
}

const TOP = 5;
const DAY_MS = 86_400_000;

/** Move a "YYYY-MM-DD" calendar day. Days carry no zone, so DST can't bite. */
const addDays = (day: string, days: number): string =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

/** The Monday on or before a calendar day. */
const mondayOf = (day: string): string =>
  addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

function rank(items: { id: string; name: string }[]): RankedItem[] {
  const counts = new Map<string, RankedItem>();
  for (const { id, name } of items) {
    const seen = counts.get(id);
    if (seen) seen.count++;
    else counts.set(id, { id, name, count: 1 });
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, TOP);
}

const minutesOf = (articles: StatsArticle[]): number =>
  articles.reduce((sum, a) => sum + a.minutes, 0);

/** Every number on the profile. Weeks start on Monday in `timeZone`. */
export function computeReadingStats(
  { articles, tags }: StatsInput,
  now: Date,
  timeZone: string,
): ReadingStats {
  // en-CA writes dates as YYYY-MM-DD, which compare as plain strings.
  const calendar = new Intl.DateTimeFormat("en-CA", { timeZone });
  const dayOf = (date: string) =>
    calendar.format(new Date(date.replace(" ", "T")));

  const finished = articles.filter((a) => a.finishedAt);
  const thisMonday = mondayOf(calendar.format(now));
  const between = (from: string, to: string): WeekStats => {
    const within = (date: string) => {
      const day = dayOf(date);
      return day >= from && day < to;
    };
    const done = finished.filter((a) => within(a.finishedAt));
    return {
      saved: articles.filter((a) => within(a.created)).length,
      finished: done.length,
      minutes: minutesOf(done),
    };
  };

  const longest = finished.reduce<StatsArticle | null>(
    (best, a) => (a.minutes > (best?.minutes ?? 0) ? a : best),
    null,
  );

  return {
    saved: articles.length,
    started: articles.filter(
      (a) => !a.finishedAt && a.progress > STARTED_THRESHOLD,
    ).length,
    finished: finished.length,
    minutes: minutesOf(finished),
    finishedPercent: articles.length
      ? Math.round((finished.length / articles.length) * 100)
      : 0,
    thisWeek: between(thisMonday, addDays(thisMonday, 7)),
    lastWeek: between(addDays(thisMonday, -7), thisMonday),
    longestRead: longest && {
      articleId: longest.id,
      title: longest.title,
      minutes: longest.minutes,
    },
    topSites: rank(articles.flatMap((a) => (a.source ? [a.source] : []))),
    topTags: rank(tags),
  };
}
