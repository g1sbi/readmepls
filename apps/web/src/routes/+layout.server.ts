import type { LayoutServerLoad } from "./$types";
import { fetchCollections, normalizeTier, resolveTier } from "@readmepls/core";
import { COLLECTIONS_DEP } from "$lib/collections/dep.js";
import { tierConfig } from "$lib/server/tier-config.js";

export const load: LayoutServerLoad = async ({ locals, depends }) => {
  depends(COLLECTIONS_DEP);
  const config = tierConfig();
  const { selfHosted } = config;

  const userRecord = locals.pb.authStore.model as { tier?: unknown } | null;
  if (!userRecord) return { tier: null, selfHosted, collections: [] };

  const tier = resolveTier({ tier: normalizeTier(userRecord.tier) }, config);
  // Runs on every route: a PocketBase hiccup must not take down the whole app.
  const collections = await fetchCollections(locals.pb).catch((err) => {
    console.error("root layout: fetchCollections failed", err);
    return [];
  });
  return { tier, selfHosted, collections };
};
