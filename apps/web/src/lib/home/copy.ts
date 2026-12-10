/** Pure copy helpers for the home page. */

export function greetingWord(now: Date): "Morning" | "Afternoon" | "Evening" {
  const h = now.getHours(); // local time on purpose: it is the reader's morning
  if (h >= 5 && h <= 11) return "Morning";
  if (h >= 12 && h <= 17) return "Afternoon";
  return "Evening";
}

const WORDS = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
];

/** The page renders `{greeting}. {lead}<mark>{marked}</mark>{tail}`. */
export function helloLine(inProgress: number): {
  lead: string;
  marked: string;
  tail: string;
} {
  if (inProgress <= 0)
    return { lead: "", marked: "Your reading pile", tail: " starts here." };
  if (inProgress === 1)
    return { lead: "", marked: "One read", tail: " in progress." };
  const n = inProgress < 10 ? WORDS[inProgress]! : String(inProgress);
  return { lead: "", marked: `${n} reads`, tail: " in progress." };
}

export function statsLine(
  newSinceYesterday: number,
  savedTotal: number,
): string {
  if (savedTotal <= 0) return "Nothing saved yet";
  if (newSinceYesterday <= 0) return `${savedTotal} saved`;
  return `${newSinceYesterday} new since yesterday · ${savedTotal} saved`;
}

const DAY_MS = 86_400_000;

export function pickWhy(created: string, now: Date = new Date()): string {
  // PocketBase dates are "YYYY-MM-DD HH:mm:ss.sssZ"; swap the space for Date.
  const then = new Date(created.replace(" ", "T"));
  const days = Math.floor((now.getTime() - then.getTime()) / DAY_MS);
  let when: string;
  if (days < 1) when = "today";
  else if (days === 1) when = "yesterday";
  else if (days < 14) when = `${days} days ago`;
  else if (days < 60) when = `${Math.floor(days / 7)} weeks ago`;
  else if (days < 365)
    when = `${Math.min(11, Math.floor(days / 30))} months ago`;
  else when = "over a year ago";
  return `Saved ${when}, never opened.`;
}

/** PocketBase filter datetime format. */
export function pbDate(d: Date): string {
  return d.toISOString().replace("T", " ");
}
