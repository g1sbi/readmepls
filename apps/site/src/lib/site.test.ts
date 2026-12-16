import { expect, test, vi, beforeEach } from "vitest";

// Mutable mock of the SvelteKit runtime-public-env virtual module.
const mockEnv: Record<string, string> = {};
vi.mock("$env/dynamic/public", () => ({ env: mockEnv }));

beforeEach(() => {
  for (const k of Object.keys(mockEnv)) delete mockEnv[k];
  vi.resetModules();
});

test("APP_URL uses PUBLIC_APP_URL when set", async () => {
  mockEnv.PUBLIC_APP_URL = "https://app.example.com";
  const { APP_URL } = await import("$lib/site");
  expect(APP_URL).toBe("https://app.example.com");
});

test("APP_URL falls back to localhost dev default when unset", async () => {
  const { APP_URL } = await import("$lib/site");
  expect(APP_URL).toBe("http://localhost:3000");
});

test("GITHUB_URL points at the g1sbi repo", async () => {
  const { GITHUB_URL } = await import("$lib/site");
  expect(GITHUB_URL).toBe("https://github.com/g1sbi/readmepls");
});

test("examples are tags, search and the extension, with the approved copy", async () => {
  const { EXAMPLES, EXTENSION_URL } = await import("$lib/site");
  expect(EXAMPLES.map((e) => e.id)).toEqual(["tags", "search", "extension"]);
  expect(EXAMPLES.map((e) => [e.title, e.body])).toEqual([
    [
      "Tags and collections",
      "Tag what you save and keep related reads together.",
    ],
    [
      "Search by meaning",
      "Search finds the exact words, and also passages that say the same thing differently.",
    ],
    [
      "Save from Chrome",
      "The extension saves the page you're on without opening the app.",
    ],
  ]);
  expect(EXAMPLES[2]?.link).toEqual({
    label: "Get the extension →",
    href: EXTENSION_URL,
  });
  expect(EXAMPLES[0]?.link).toBeUndefined();
});

test("link cards point at the app and the self-hosting guide", async () => {
  const { LINK_CARDS, APP_URL } = await import("$lib/site");
  expect(LINK_CARDS).toEqual([
    {
      title: "readmepls.com",
      cta: "Open the app →",
      href: APP_URL,
      tone: "ink",
    },
    {
      title: "Self-hosting guide",
      cta: "Host it yourself →",
      href: "/docs",
      tone: "marker",
    },
  ]);
});

test("pro strip has the approved copy", async () => {
  const { PRO_STRIP } = await import("$lib/site");
  expect(PRO_STRIP).toEqual({
    badge: "Pro · coming soon",
    body: "Reading recommendations, auto tags, short summaries, and more!",
    byok: "Self-hosting? Bring your own API key!",
    byokHref: "/docs#api-key",
    providers: "Works with most providers, or a model you run yourself.",
  });
});

test("hero copy is the owner's wording", async () => {
  const { HERO } = await import("$lib/site");
  expect(HERO.before + HERO.highlight + HERO.after).toBe(
    "Save it now. Actually read it later, pls.",
  );
  expect(HERO.highlight).toBe("Actually read it");
  expect(HERO.sub).toBe(
    "Save your favorite articles, YouTube videos, X threads, and more in a beautiful and easy to use reader.",
  );
});

test("wikipedia credit links the article and the license", async () => {
  const { WIKI_ARTICLE_URL, CC_BY_SA_URL } = await import("$lib/site");
  expect(WIKI_ARTICLE_URL).toBe(
    "https://en.wikipedia.org/wiki/Navier%E2%80%93Stokes_equations",
  );
  expect(CC_BY_SA_URL).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
});

test("landing copy never says AI and has no em or en dashes", async () => {
  const m = await import("$lib/site");
  const strings = JSON.stringify([
    m.HERO,
    m.EXAMPLES,
    m.LINK_CARDS,
    m.PRO_STRIP,
    m.FOOTER_LINE,
  ]);
  expect(strings).not.toMatch(/\bAI\b/);
  expect(strings).not.toMatch(/[—–]/);
  expect(m.FOOTER_LINE).toBe("actually read it. pls.");
});
