import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "@sveltejs/kit";
import { handleCapture, pbEnqueue, type EnqueueJob } from "@readmepls/core";
import { servicePb } from "$lib/server/pb.js";
import { requireVerified } from "$lib/server/require-verified.js";

// Users may not create jobs themselves (the job decides whether the worker
// runs the AI provider), so the job goes in through the service client.
const enqueue: EnqueueJob = (job) => servicePb().then((s) => pbEnqueue(s)(job));

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.userId) throw error(401, "unauthenticated");
  const selfHosted = process.env.SELF_HOSTED === "true";
  requireVerified(locals, selfHosted);
  const { url } = (await request.json()) as { url?: string };
  if (!url) throw error(400, "missing url");

  // Saving is never limited. Self-hosted tags with the operator's provider;
  // hosted leaves AI off until Pro decides it per user (#44).
  const outcome = await handleCapture(locals.pb, locals.userId, url, {
    enqueue,
    ai: selfHosted,
  });
  return json(outcome.body, { status: outcome.status });
};
