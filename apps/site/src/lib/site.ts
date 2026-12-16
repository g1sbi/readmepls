import { env } from "$env/dynamic/public";

// Single source of truth for outward-facing links and marketing copy.
// APP_URL is the absolute origin of the reader app (a relative link can't cross
// origins). Operators set PUBLIC_APP_URL; the Docker build bakes the sentinel
// __APP_URL__, which the container entrypoint rewrites to $APP_URL at start.
// Fallback covers local `vite dev` with no env set (web's default dev port).
export const APP_URL = env.PUBLIC_APP_URL || "http://localhost:3000";

export const GITHUB_URL = "https://github.com/g1sbi/readmepls";

// The published Chrome Web Store listing. `site` and `web` are separate apps
// with no shared constants package, so this URL is intentionally duplicated
// from the web app's GetExtensionDialog.
export const EXTENSION_URL =
  "https://chromewebstore.google.com/detail/cjnlkadkjleamnkjehbnblnblcappaje";

// Landing copy (spec: docs/superpowers/specs/2026-12-16-landing-marker-design.md §3).
// Never mention "AI" here; Pro is described by what it does.
export const FOOTER_LINE = "actually read it. pls.";

export const HERO = {
  before: "Save it now. ",
  highlight: "Actually read it",
  after: " later, pls.",
  sub: "Save your favorite articles, YouTube videos, X threads, and more in a beautiful and easy to use reader.",
} as const;

export type ExampleId = "tags" | "search" | "extension";
export type Example = {
  id: ExampleId;
  title: string;
  body: string;
  link?: { label: string; href: string };
};

export const EXAMPLES: readonly Example[] = [
  {
    id: "tags",
    title: "Tags and collections",
    body: "Tag what you save and keep related reads together.",
  },
  {
    id: "search",
    title: "Search by meaning",
    body: "Search finds the exact words, and also passages that say the same thing differently.",
  },
  {
    id: "extension",
    title: "Save from Chrome",
    body: "The extension saves the page you're on without opening the app.",
    link: { label: "Get the extension →", href: EXTENSION_URL },
  },
];

// `href` for internal routes is unresolved; components pass it through resolve().
export type LinkCard = {
  title: string;
  cta: string;
  href: string;
  tone: "ink" | "marker";
};

export const LINK_CARDS: readonly LinkCard[] = [
  { title: "readmepls.com", cta: "Open the app →", href: APP_URL, tone: "ink" },
  {
    title: "Self-hosting guide",
    cta: "Host it yourself →",
    href: "/docs",
    tone: "marker",
  },
];

export type ProStrip = {
  badge: string;
  body: string;
  byok: string;
  byokHref: string;
  providers: string;
};

// "providers" is only true once #66 (provider choice) ships; merge after it.
export const PRO_STRIP: ProStrip = {
  badge: "Pro · coming soon",
  body: "Reading recommendations, auto tags, short summaries, and more!",
  byok: "Self-hosting? Bring your own API key!",
  byokHref: "/docs#api-key",
  providers: "Works with most providers, or a model you run yourself.",
};

// The demos quote Wikipedia's "Navier–Stokes equations" (CC BY-SA 4.0).
export const WIKI_ARTICLE_URL =
  "https://en.wikipedia.org/wiki/Navier%E2%80%93Stokes_equations";
export const CC_BY_SA_URL = "https://creativecommons.org/licenses/by-sa/4.0/";
