import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { RecordModel } from "pocketbase";
import { z } from "zod";
import type { SourceType, ExtractStatus, TocEntry } from "@readmepls/types";

export interface ContentFields {
  content_hash: string;
  source_type: SourceType;
  title: string;
  author: string | null;
  site_name: string | null;
  lang: string | null;
  excerpt: string;
  content_html: string;
  content_text: string;
  toc: TocEntry[];
  word_count: number;
  read_time: number;
  hero_image: string | null;
  published_at: string | null;
  ai_tags_json: string[];
  fetched_at: string;
  extract_status: ExtractStatus;
  failure_reason: string | null;
}

/**
 * Write the content row for a canonical_url, updating in place if one
 * already exists (e.g. a retried job re-running extraction after a prior
 * failure) rather than colliding with content's unique index on
 * canonical_url. Idempotent and race-safe: job claiming serializes per-job,
 * not per-URL, so two processJob runs for the same canonical_url can create()
 * concurrently — the loser is caught and re-read/updated instead of throwing.
 */
export interface UpsertOptions {
  /**
   * The job ran no AI. A shared or retried page may already carry tags and a
   * summary from an earlier run, so an update leaves `ai_tags_json` alone and
   * only fills `excerpt` when the row has none. A new row is written as given.
   */
  keepAi?: boolean;
}

const storedExcerptSchema = z.object({ excerpt: z.string().nullish() });

function updateFields(
  row: RecordModel,
  fields: ContentFields,
  opts: UpsertOptions,
): Partial<ContentFields> {
  if (!opts.keepAi) return fields;
  const { ai_tags_json: _tags, excerpt, ...rest } = fields;
  const stored = storedExcerptSchema.safeParse(row);
  const hasExcerpt = stored.success && !!stored.data.excerpt;
  return hasExcerpt ? rest : { ...rest, excerpt };
}

export async function upsertContent(
  pb: PocketBase,
  canonicalUrl: string,
  fields: ContentFields,
  opts: UpsertOptions = {},
) {
  const existing = await findByCanonicalUrl(pb, canonicalUrl);
  if (existing) {
    return pb
      .collection("content")
      .update(existing.id, updateFields(existing, fields, opts));
  }

  try {
    return await pb
      .collection("content")
      .create({ canonical_url: canonicalUrl, ...fields });
  } catch (err) {
    // Lost a create race on the unique canonical_url index — re-read the winner.
    if (err instanceof ClientResponseError && err.status === 400) {
      const winner = await findByCanonicalUrl(pb, canonicalUrl);
      if (winner) {
        return pb
          .collection("content")
          .update(winner.id, updateFields(winner, fields, opts));
      }
    }
    throw err;
  }
}

async function findByCanonicalUrl(pb: PocketBase, canonicalUrl: string) {
  try {
    return await pb
      .collection("content")
      .getFirstListItem(
        pb.filter("canonical_url = {:url}", { url: canonicalUrl }),
      );
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}
