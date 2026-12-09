import { redirect } from "@sveltejs/kit";
import { z } from "zod";
import { normalizeTier, resolveTier } from "@readmepls/core";
import { tierConfig } from "$lib/server/tier-config.js";
import type { PageServerLoad } from "./$types";

const userSchema = z.object({
  email: z.string(),
  created: z.string(),
  tier: z.unknown().optional(),
});

const monthYear = new Intl.DateTimeFormat("en", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "Nov 2026", or null when PocketBase's `created` doesn't parse. */
function memberSince(created: string): string | null {
  const date = new Date(created.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? null : monthYear.format(date);
}

export const load: PageServerLoad = async ({ locals }) => {
  // hooks' routeGuard already sends signed-out visitors to /login; this only
  // keeps getOne from being called with no id if that ever changes.
  if (!locals.userId) redirect(303, "/login");

  // Fresh read: the layout's cached auth model lags plan changes.
  const user = userSchema.parse(
    await locals.pb.collection("users").getOne(locals.userId),
  );
  const config = tierConfig();
  const { selfHosted } = config;
  // The effective tier: self-hosted is Pro whenever an AI provider is set.
  const tier = resolveTier({ tier: normalizeTier(user.tier) }, config);

  return {
    email: user.email,
    memberSince: memberSince(user.created),
    tier,
    selfHosted,
  };
};
