// Loaded as a classic script in <head> so the theme is set before first paint
// (MV3's CSP forbids the inline boot script the web app uses).
import { applyTheme } from "./theme.js";

applyTheme(document, matchMedia("(prefers-color-scheme: dark)"));
