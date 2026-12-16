import type PocketBase from "pocketbase";
import type { RecordModel } from "pocketbase";
import type { Highlight } from "@readmepls/types";
import { parseHighlight } from "./record.js";

export const HIGHLIGHTS_PER_PAGE = 30;

/** A highlight with enough about its article to place it. */
export type HighlightEntry = {
  highlight: Highlight;
  title: string;
  site: string;
};

export type HighlightPage = {
  entries: HighlightEntry[];
  total: number;
  more: boolean;
};

function toEntry(row: RecordModel): HighlightEntry {
  const article = row.expand?.article as RecordModel | undefined;
  const content = article?.expand?.content as RecordModel | undefined;
  const source = content?.expand?.source as RecordModel | undefined;
  const address = String(article?.url ?? "").replace(/^https?:\/\//, "");
  return {
    highlight: parseHighlight(row),
    title: content?.title || address,
    site: source?.name || source?.host || (address.split("/")[0] ?? ""),
  };
}

/** One page of the reader's highlights across every article, newest first.
 *  The API rules on `highlights` limit it to the signed-in user. */
export async function loadHighlightPage(
  pb: PocketBase,
  page: number,
): Promise<HighlightPage> {
  const list = await pb
    .collection("highlights")
    .getList(page, HIGHLIGHTS_PER_PAGE, {
      // The id settles ties, so paging never shuffles same-second rows.
      sort: "-created,-id",
      expand: "article.content.source",
      // Never pull article bodies just to name them.
      fields:
        "id,user,article,text,color,note,created," +
        "expand.article.url,expand.article.expand.content.title," +
        "expand.article.expand.content.expand.source.name," +
        "expand.article.expand.content.expand.source.host",
      requestKey: null,
    });
  return {
    entries: list.items.map(toEntry),
    total: list.totalItems,
    more: page < list.totalPages,
  };
}
