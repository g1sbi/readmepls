import { z } from "zod";

const count = z.number().int().nonnegative();

export const WeekStats = z.object({
  saved: count,
  finished: count,
  minutes: count,
});
export type WeekStats = z.infer<typeof WeekStats>;

export const RankedItem = z.object({ id: z.string(), name: z.string(), count });
export type RankedItem = z.infer<typeof RankedItem>;

/** A reader's numbers, as `GET /api/stats` returns them. */
export const ReadingStats = WeekStats.extend({
  /** Opened, not finished. Undated, so it has no weekly figure. */
  started: count,
  finishedPercent: count.max(100),
  thisWeek: WeekStats,
  lastWeek: WeekStats,
  longestRead: z
    .object({ articleId: z.string(), title: z.string(), minutes: count })
    .nullable(),
  topSites: z.array(RankedItem),
  topTags: z.array(RankedItem),
});
export type ReadingStats = z.infer<typeof ReadingStats>;
