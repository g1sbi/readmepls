import type { RecordModel } from "pocketbase";
import { Highlight } from "@readmepls/types";

/** A PocketBase `highlights` row as the app's validated model. */
export function parseHighlight(r: RecordModel): Highlight {
  return Highlight.parse({
    id: r.id,
    user: r.user,
    article: r.article,
    text: r.text,
    prefix: r.prefix ?? "",
    suffix: r.suffix ?? "",
    startOffset: r.start_offset ?? 0,
    endOffset: r.end_offset ?? 0,
    color: r.color,
    note: r.note ?? "",
    created: r.created,
  });
}
