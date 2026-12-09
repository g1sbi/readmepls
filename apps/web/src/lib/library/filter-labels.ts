import type { DatePreset, TimeBucket } from "@readmepls/types";

// Display copy for filter values. URL params and enum values stay raw; only
// the text users read is sentence case.
export const TIME_LABELS: Record<TimeBucket, string> = {
  quick: "Quick (<5m)",
  medium: "Medium (5–15m)",
  long: "Long (>15m)",
};

export const DATE_LABELS: Record<DatePreset, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  year: "This year",
  older: "Older",
};

/** Uppercase the first character of a raw filter value for display. */
export function sentence(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
