/**
 * A worker failure_reason as the UI shows it. The worker writes lowercase
 * fragments ("no readable content"); the UI speaks in sentences. Display
 * only: stored values are untouched. Null when there's nothing to show, so
 * the caller's fallback copy applies.
 */
export function displayReason(
  reason: string | null | undefined,
): string | null {
  const r = reason?.trim();
  if (!r) return null;
  const sentence = r.charAt(0).toUpperCase() + r.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}
