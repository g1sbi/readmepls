import type PocketBase from "pocketbase";
import { z } from "zod";
import type { ReadingStats } from "@readmepls/types";
import { computeReadingStats, type StatsArticle } from "./reading-stats.js";

// An article has no content until it's extracted, and content has no source
// for some captures, so both expands are optional.
const ArticleRow = z
  .object({
    id: z.string(),
    url: z.string(),
    created: z.string(),
    finished_at: z.string(),
    progress: z.number(),
    expand: z
      .object({
        content: z
          .object({
            title: z.string(),
            read_time: z.number(),
            expand: z
              .object({
                source: z
                  .object({
                    id: z.string(),
                    host: z.string(),
                    name: z.string(),
                  })
                  .optional(),
              })
              .optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .transform((row): StatsArticle => {
    const content = row.expand?.content;
    const source = content?.expand?.source;
    return {
      id: row.id,
      created: row.created,
      finishedAt: row.finished_at,
      progress: row.progress,
      title: content?.title || row.url,
      minutes: content?.read_time ?? 0,
      source: source
        ? { id: source.id, name: source.name || source.host }
        : null,
    };
  });

const TagRow = z
  .object({
    expand: z.object({ tag: z.object({ id: z.string(), name: z.string() }) }),
  })
  .transform((row) => row.expand.tag);

/** `pb` must be signed in as the reader: the API rules on `articles` and
 *  `article_tags` are what keep everyone else's rows out. */
export async function fetchReadingStats(
  pb: PocketBase,
  now: Date,
  timeZone: string,
): Promise<ReadingStats> {
  const [articles, tags] = await Promise.all([
    pb.collection("articles").getFullList({
      expand: "content.source",
      // Never pull article bodies just to count.
      fields:
        "id,url,created,finished_at,progress," +
        "expand.content.title,expand.content.read_time," +
        "expand.content.expand.source.id,expand.content.expand.source.host," +
        "expand.content.expand.source.name",
      requestKey: null,
    }),
    pb.collection("article_tags").getFullList({
      filter: pb.filter("source = {:manual}", { manual: "manual" }),
      expand: "tag",
      fields: "expand.tag.id,expand.tag.name",
      requestKey: null,
    }),
  ]);
  return computeReadingStats(
    {
      articles: z.array(ArticleRow).parse(articles),
      tags: z.array(TagRow).parse(tags),
    },
    now,
    timeZone,
  );
}
