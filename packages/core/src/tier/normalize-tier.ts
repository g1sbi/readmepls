import type { Tier } from "@readmepls/types";

/** Anything but an exact "pro" is Standard, so unknown stored values never grant Pro. */
export function normalizeTier(raw: unknown): Tier {
  return raw === "pro" ? "pro" : "standard";
}
