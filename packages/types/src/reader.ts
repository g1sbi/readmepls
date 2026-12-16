import { z } from "zod";

// Reader typography is fixed by design tokens; the reader picks the colour
// theme and how wide the text column runs.
export const READER_WIDTHS = ["narrow", "standard", "wide"] as const;
export const ReaderWidth = z.enum(READER_WIDTHS);
export type ReaderWidth = z.infer<typeof ReaderWidth>;

export const ReaderPrefs = z.object({
  theme: z.enum(["light", "dark", "system"]),
  // Older rows have no width, or a retired numeric one.
  width: ReaderWidth.catch("standard"),
});
export type ReaderPrefs = z.infer<typeof ReaderPrefs>;
