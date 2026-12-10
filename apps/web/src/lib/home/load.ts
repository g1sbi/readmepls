import type PocketBase from "pocketbase";
import { STARTED_THRESHOLD, FINISHED_THRESHOLD } from "@readmepls/core";
import type { ArticleRecord } from "../article/record.js";
import { pbDate } from "./copy.js";

export type HomeStats = {
  inProgress: number;
  savedTotal: number;
  newSinceYesterday: number;
};

export type ContinueData = { articles: ArticleRecord[]; total: number };

const DAY_MS = 86_400_000;

// The SDK auto-cancels requests that share a key (method + path), and home
// fires several "articles" requests at once, so each opts out with
// requestKey: null.

function inProgressFilter(pb: PocketBase): string {
  return pb.filter(
    "status != {:archived} && progress > {:started} && progress < {:finished}",
    {
      archived: "archived",
      started: STARTED_THRESHOLD,
      finished: FINISHED_THRESHOLD,
    },
  );
}

/** The pick of the day: the oldest saved article never opened. */
export async function loadPick(pb: PocketBase): Promise<ArticleRecord | null> {
  const list = await pb.collection("articles").getList<ArticleRecord>(1, 1, {
    filter:
      'status = "unread" && progress = 0 && content.extract_status = "ok"',
    sort: "created",
    expand: "content.source",
    requestKey: null,
  });
  return list.items[0] ?? null;
}

/** Up to three started articles, most recently read first. */
export async function loadContinueReading(
  pb: PocketBase,
): Promise<ContinueData | null> {
  const list = await pb.collection("articles").getList<ArticleRecord>(1, 3, {
    filter: inProgressFilter(pb),
    sort: "-updated",
    expand: "content.source",
    requestKey: null,
  });
  return list.items.length
    ? { articles: list.items, total: list.totalItems }
    : null;
}

/** The greeting's facts: counts only, no records. */
export async function loadHomeStats(
  pb: PocketBase,
  now: Date,
): Promise<HomeStats> {
  const articles = pb.collection("articles");
  const count = (filter?: string) =>
    articles
      .getList(1, 1, {
        ...(filter ? { filter } : {}),
        fields: "id",
        requestKey: null,
      })
      .then((l) => l.totalItems);
  const [savedTotal, inProgress, newSinceYesterday] = await Promise.all([
    count(),
    count(inProgressFilter(pb)),
    count(
      pb.filter("created >= {:t}", {
        t: pbDate(new Date(now.getTime() - DAY_MS)),
      }),
    ),
  ]);
  return { savedTotal, inProgress, newSinceYesterday };
}
