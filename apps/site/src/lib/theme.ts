// Light/dark for the marketing site. Marker's dark tokens are scoped to
// [data-theme="dark"]; the boot script in app.html applies the remembered
// choice (or the system setting) before first paint, this flips it later.
export type Theme = "light" | "dark";

/** localStorage key; app.html's boot script reads the same key. */
export const THEME_KEY = "theme";

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Blocked storage (private mode, policies): the switch still applies for
    // this page view, it just isn't remembered.
  }
}
