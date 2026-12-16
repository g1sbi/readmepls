import { ReaderWidth } from "@readmepls/types";

/** Read before first paint by the boot script in app.html. */
const STORAGE_KEY = "reading-width";

/** Precedence: account → this device → standard, like the theme. */
export function resolveReaderWidth(
  stored: string | null,
  accountWidth: unknown,
): ReaderWidth {
  for (const candidate of [accountWidth, stored]) {
    const parsed = ReaderWidth.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }
  return "standard";
}

/** tokens.css keys --reading-measure on the attribute. */
export function applyReaderWidth(width: ReaderWidth): void {
  document.documentElement.dataset.readingWidth = width;
  try {
    localStorage.setItem(STORAGE_KEY, width);
  } catch {
    // storage blocked (private mode): the account still has it
  }
}

export function storedReaderWidth(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export const readerWidthLabel: Record<ReaderWidth, string> = {
  narrow: "Narrow",
  standard: "Standard",
  wide: "Wide",
};

/** Root-layout context ("readerWidth"). */
export type ReaderWidthContext = {
  readonly current: ReaderWidth;
  set: (width: ReaderWidth) => void;
};
