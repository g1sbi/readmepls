import type PocketBase from "pocketbase";
import { canonicalizeUrl } from "../url/canonicalize.js";
import { classifySource } from "../source/classify.js";

/**
 * Queue the extraction job for a canonical URL. Production passes the service
 * (superuser) client's `pbEnqueue`: users may not create jobs themselves.
 * `ai` tells the worker whether to run the AI provider for this job.
 * `created: false` means a job for this URL was already queued (joined).
 */
export type EnqueueJob = (job: {
  user: string;
  canonical_url: string;
  ai: boolean;
}) => Promise<{ created: boolean }>;

/** Saving is never limited; `ai` only decides whether the job gets AI tags. */
export interface CaptureOptions {
  enqueue: EnqueueJob;
  ai: boolean;
}

export interface CaptureOutcome {
  status: number;
  body: { articleId?: string; cached?: boolean; error?: string };
}

/**
 * True when a PocketBase create/update error is a unique-index violation.
 * The real pocketbase JS SDK's `ClientResponseError.data` getter returns the
 * raw `{code, message, data}` response body, so field errors are nested one
 * level deeper (`err.data.data.<field>.code`) than `err.data.<field>.code`.
 * Support both: some callers (and this file's own unit tests) pass the
 * field-error map directly on `.data`/`.response.data`.
 */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as {
    data?:
      | { data?: Record<string, { code?: string }> }
      | Record<string, { code?: string }>;
    response?: {
      data?:
        | { data?: Record<string, { code?: string }> }
        | Record<string, { code?: string }>;
    };
  };
  const body = e?.data ?? e?.response?.data;
  const fields =
    (body as { data?: Record<string, { code?: string }> } | undefined)?.data ??
    (body as Record<string, { code?: string }> | undefined);
  return (
    !!fields &&
    Object.values(fields).some((f) => f?.code === "validation_not_unique")
  );
}

/** Enqueue via `pb` (the service client), deduped by the canonical_url index. */
export function pbEnqueue(pb: PocketBase): EnqueueJob {
  return async ({ user, canonical_url, ai }) => {
    try {
      await pb.collection("jobs").create({
        user,
        canonical_url,
        type: "extract",
        status: "queued",
        attempts: 0,
        ai,
      });
      return { created: true };
    } catch (err) {
      // The only tolerable failure is the unique-index violation that means a
      // job for this URL is already queued (concurrent capture). Anything else
      // — DB down, misconfigured API rule — must surface, not silently leave
      // the article with no job to process.
      if (isUniqueViolation(err)) return { created: false };
      throw err;
    }
  };
}

export async function handleCapture(
  pb: PocketBase,
  userId: string,
  rawUrl: string,
  opts: CaptureOptions,
): Promise<CaptureOutcome> {
  let canonical: string;
  try {
    canonical = canonicalizeUrl(rawUrl);
  } catch {
    return { status: 400, body: { error: "invalid url" } };
  }

  // cache lookup
  const existing = await pb
    .collection("content")
    .getFirstListItem(`canonical_url = "${canonical}"`)
    .catch(() => null);

  if (existing) {
    const article = await pb.collection("articles").create({
      user: userId,
      content: existing.id,
      url: rawUrl,
      canonical_url: canonical,
      status: "unread",
      progress: 0,
      is_private: false,
    });
    return { status: 200, body: { articleId: article.id, cached: true } };
  }

  // enqueue job (deduped by canonical_url unique index). A joined job
  // (`created: false`) is fine: its extraction fills this article too.
  await opts.enqueue({ user: userId, canonical_url: canonical, ai: opts.ai });

  const article = await pb.collection("articles").create({
    user: userId,
    url: rawUrl,
    canonical_url: canonical,
    status: "unread",
    progress: 0,
    is_private: false,
  });
  // classify is recorded on content later by the worker; we call it here only to
  // validate the URL is well-formed for a known source path.
  classifySource(canonical);
  return { status: 200, body: { articleId: article.id, cached: false } };
}
