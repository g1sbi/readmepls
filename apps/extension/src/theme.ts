export type Theme = "light" | "dark";

/** The design tokens key light/dark off data-theme, not the media query. */
export function resolveTheme(prefersDark: boolean): Theme {
  return prefersDark ? "dark" : "light";
}

/** Stamp data-theme from the system preference and keep it in sync. */
export function applyTheme(
  doc: Document,
  mql: Pick<MediaQueryList, "matches" | "addEventListener">,
): void {
  const set = (dark: boolean) => {
    doc.documentElement.dataset.theme = resolveTheme(dark);
  };
  set(mql.matches);
  mql.addEventListener("change", (e) => set(e.matches));
}
