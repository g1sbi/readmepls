export type NavKey = "home" | "library";

export interface NavItem {
  key: NavKey;
  label: string;
  href: "/" | "/library";
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "home", label: "Home", href: "/" },
  { key: "library", label: "Library", href: "/library" },
];

const pathOf = (pathname: string) => pathname.split(/[?#]/)[0] ?? "";

/** The shell's one breakpoint (Tailwind `md`): sidebar above, tabs below. */
export const WIDE_QUERY = "(min-width: 48rem)";

/**
 * Where the reader switches to its focused layout (Tailwind `lg`): edge
 * chapters, highlight map and panel above, the phone bar and sheets below.
 * A portrait tablet reads as a phone here, which is what the renders show.
 */
export const DESKTOP_QUERY = "(min-width: 64rem)";

/** `pathname` is `base` itself or a path beneath it (not `/readme` for `/read`). */
export const under = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

export function activeKey(
  pathname: string,
): NavKey | "collections" | "profile" | "settings" | null {
  pathname = pathOf(pathname);
  if (pathname === "/") return "home";
  // The reader is not "in" any section -- it's reached from all of them.
  if (under(pathname, "/library")) return "library";
  if (under(pathname, "/collections")) return "collections";
  if (under(pathname, "/profile") || under(pathname, "/highlights"))
    return "profile";
  if (under(pathname, "/settings")) return "settings";
  return null;
}

export type ShellKind = "app" | "reader" | "none";

export function shellFor(pathname: string): ShellKind {
  const path = pathOf(pathname);
  // Public share cards are for visitors, signed in or not: never the app shell.
  if (under(path, "/login") || under(path, "/verify") || under(path, "/s")) {
    return "none";
  }
  if (under(path, "/read")) return "reader";
  return "app";
}

/** The `<slug>` of `/collections/<slug>`, decoded; null elsewhere. */
export function activeCollectionSlug(pathname: string): string | null {
  const path = pathOf(pathname);
  if (!under(path, "/collections")) return null;
  const seg = path.split("/")[2];
  if (!seg) return null;
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}
