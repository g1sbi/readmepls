# Landing page in Marker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move Marker's tokens, fonts and marker styles into a shared `@readmepls/design` package, then rebuild the marketing site (`apps/site`) on it with the approved landing layout, animated demos and new copy.

**Architecture:** `packages/design` ships CSS source and font files (no build step, like `core`/`types`). Each app copies the package's fonts into `static/fonts` (gitignored) before `dev`/`build`, so the `/fonts/...` URLs and preloads stay unchanged. The site imports the package CSS, gets a theme boot script, and is rebuilt as small Svelte components; the four demos share one player component and one `playAtCenter` action.

**Tech Stack:** SvelteKit 2 + Svelte 5 (runes), adapter-static, Vitest + @testing-library/svelte (jsdom), plain CSS on tokens, pnpm workspace.

**Spec:** `docs/superpowers/specs/2026-12-16-landing-marker-design.md` (issue #16). Approved mockup with all demo markup and keyframes: `.superpowers/brainstorm/583362-1797416780/content/full-page.html` (gitignored; also copied to `~/Documents/readmepls/2026-12-16-landing-preview/landing-preview.html`). Port demo markup and keyframes from it.

## Global Constraints

- Branch: `feat/landing-marker` off `develop`. Never push. Conventional Commits, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- TDD: change or write the failing test first in every task.
- Tokens only in components: no hex/rgb colors, no font names. Text on yellow uses `var(--color-text-on-marker)`.
- No Tailwind or shadcn in `apps/site`.
- Width media queries use the shared breakpoints only: `40rem`, `48rem`, `64rem` (example rows stack below `48rem`).
- Landing copy is verbatim from spec §3; no "AI" anywhere in landing copy; no em or en dashes in any rendered site text outside code blocks; sentence-case headings.
- Mobile first: no horizontal overflow at 360px; tap targets ≥ 44px.
- Demos: play once (~6s, `--t: 6s`), start via IntersectionObserver `rootMargin: "-45% 0px -45% 0px"`, threshold 0, stop on last frame, "↻ Replay" appears at the end; reduced motion = last frame, no Replay; `role="img"` + `aria-label`, inner text `aria-hidden`.
- Wikipedia credit: "Text from Wikipedia, CC BY-SA 4.0", linking `https://en.wikipedia.org/wiki/Navier%E2%80%93Stokes_equations` and `https://creativecommons.org/licenses/by-sa/4.0/`.
- Keep the `APP_URL` sentinel mechanism (`$lib/site.ts`, `docker-entrypoint.d/40-app-url.sh`) and the `/docs` `?raw` inlining.
- `pnpm --filter <pkg> test` doesn't work; run tests with `pnpm exec vitest run <pattern>`.
- Merge to `develop` only after #66 has merged (spec "Ordering"). This plan stops at a finished, locally committed branch plus screenshots.

## Review Focus

1. **No JavaScript (prerendered HTML, JS off):** demos must show their last frame, not freeze on frame 0 or render blank. CSS defaults to the final frame; the action adds `armed` (paused at start) only when it can also run them. Test in Task 4.
2. **Reduced motion and no IntersectionObserver:** last frame shown, no Replay button, no `armed`. Test in Task 4.
3. **Replay pressed mid-play or twice:** every animation in the demo restarts from 0, and the Replay button hides again until the end. Missing `getAnimations` (old browsers, jsdom) must not throw. Test in Task 4.
4. **Dark mode:** the yellow link card, the Pro badge and the yellow buttons keep dark text (`--color-text-on-marker`); a source guard asserts site components contain no hex colors. Test in Task 7.
5. **360px wide:** no horizontal scroll from the demos (fixed-width popups, long URL bar, long Wikipedia title). Checked in the browser in Task 9 with `document.documentElement.scrollWidth <= innerWidth`.

---

### Task 1: Create `@readmepls/design` and move the web app onto it

**Files:**

- Create: `packages/design/package.json`, `packages/design/src/{tokens,fonts,marker,scrollbar}.css` (first three via `git mv` from `apps/web/src/lib/styles/`), `packages/design/fonts/*` (`git mv` of every file in `apps/web/static/fonts/`), `packages/design/bin/copy-fonts.mjs`, `packages/design/src/copy-fonts.test.ts`
- Move tests: `git mv apps/web/src/lib/styles/{marker,theme-scope}.test.ts packages/design/src/`
- Modify: `apps/web/src/routes/+layout.svelte:2-4`, `apps/web/src/app.css:19-25` (html scrollbar rule moves to `scrollbar.css`), `apps/web/package.json`, `.gitignore`, and the path constants in `apps/web/src/lib/styles/{fonts,tokens,motion,reading,scrollbar}.test.ts`, `apps/web/src/lib/breakpoints.test.ts:10-13`
- Modify: `apps/web/Dockerfile:12-14` (add `COPY packages/design/package.json packages/design/`), `apps/site/Dockerfile` (same line; and `COPY packages/design ./packages/design` in the build stage)

**Interfaces:**

- Produces: package `@readmepls/design` with `exports`: `"./tokens.css"`, `"./fonts.css"`, `"./marker.css"`, `"./scrollbar.css"` → `./src/*.css`; `bin`: `{ "readmepls-design-fonts": "./bin/copy-fonts.mjs" }`.
- Produces: `copyFonts(dest: string): Promise<string[]>` exported from `bin/copy-fonts.mjs` (copies every file in `packages/design/fonts/` into `dest`, creating it; returns the copied file names). Run as a CLI with `dest` as argv[2], relative to cwd.
- Produces: `scrollbar.css` holds exactly the `html { scrollbar-width: thin; scrollbar-color: … }` rule from web `app.css`.

- [ ] **Step 1: Create branch** `git switch -c feat/landing-marker develop`.
- [ ] **Step 2: Write the failing test** `packages/design/src/copy-fonts.test.ts`:
  ```ts
  test("copyFonts copies every font into the destination", async () => {
    const dest = mkdtempSync(join(tmpdir(), "fonts-"));
    const names = await copyFonts(join(dest, "static/fonts"));
    expect(names).toContain("ronzino-regular.woff2");
    expect(names).toContain("ronzino-OFL.txt");
    expect(names).toContain("ibm-plex-mono-400.woff2");
    for (const n of names)
      expect(existsSync(join(dest, "static/fonts", n))).toBe(true);
  });
  ```
- [ ] **Step 3: Run it to see it fail.** `pnpm exec vitest run packages/design` → FAIL (module not found).
- [ ] **Step 4: Do the moves** (`git mv` as listed), write `package.json` (`"type": "module"`, `"version": "0.0.0"`, exports and bin above), `copy-fonts.mjs`, and `scrollbar.css`. Add `"@readmepls/design": "workspace:*"` to web dependencies; set web scripts `"dev": "readmepls-design-fonts static/fonts && vite dev"`, `"build": "readmepls-design-fonts static/fonts && vite build"`. Add `apps/*/static/fonts/` to `.gitignore`. Run `pnpm install`.
- [ ] **Step 5: Repoint the web app.** `+layout.svelte` imports `@readmepls/design/fonts.css`, `/tokens.css`, `/marker.css`, `/scrollbar.css` in the same order as before (scrollbar after marker, before `../app.css`). Moved tests keep their `__dirname` paths (files sit beside them). Tests left in web read moved files through one constant each, `const DESIGN = resolve(__dirname, "../../../../../packages/design")` (adjust depth per file), keeping every assertion unchanged in substance; `fonts.test.ts` checks font files exist in `DESIGN/fonts`; `scrollbar.test.ts` reads `DESIGN/src/scrollbar.css`; `breakpoints.test.ts` drops `lib/styles/tokens.css` from `ALLOWED_FILES`.
- [ ] **Step 6: Run the whole suite.** `pnpm test` → all pass, test count equal to before plus 1. `pnpm typecheck` and `pnpm lint` → clean.
- [ ] **Step 7: Commit.** `refactor: move Marker tokens and fonts into @readmepls/design`.

### Task 2: Checkpoint before site work

No code unless something fails (then fix with `superpowers:systematic-debugging`, commit as `fix:`).

- [ ] **Step 1:** `pnpm --filter @readmepls/web build` → succeeds; `apps/web/static/fonts/ronzino-regular.woff2` exists after it.
- [ ] **Step 2:** Run the web dev server, open it with Playwright in light and dark; in the console `document.fonts.check('16px Ronzino')` is `true` and no `/fonts/` request 404s.
- [ ] **Step 3:** `docker build -f apps/web/Dockerfile .` → succeeds. (Site image is built in Task 9.)

### Task 3: Site foundation: package CSS, theme boot, copy constants

**Files:**

- Modify: `apps/site/package.json` (drop `@fontsource-variable/fredoka`, add `@readmepls/design`, same `dev`/`build` font-copy prefix as web), `apps/site/src/app.html`, `apps/site/src/app.css` (rewrite), `apps/site/src/routes/+layout.svelte`, `apps/site/src/lib/site.ts`, `apps/site/src/lib/site.test.ts`
- Create: `apps/site/src/app-html.test.ts`
- Delete: `apps/site/static/hero.png`

**Interfaces:**

- Produces in `$lib/site.ts` (keep `APP_URL`, `GITHUB_URL`, `EXTENSION_URL`; delete `TAGLINE`, `REEL_WORDS`, `STEPS`, `FEATURES`, `Step`, `Feature`):

  ```ts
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
  export const EXAMPLES: readonly Example[]; // spec §3, in order tags, search, extension; extension link "Get the extension →" → EXTENSION_URL
  export type LinkCard = {
    title: string;
    cta: string;
    href: string;
    tone: "ink" | "marker";
  };
  export const LINK_CARDS: readonly LinkCard[]; // "readmepls.com"/"Open the app →"/APP_URL/ink; "Self-hosting guide"/"Host it yourself →"/"/docs"/marker
  export type ProStrip = {
    badge: string;
    body: string;
    byok: string;
    byokHref: string;
    providers: string;
  };
  export const PRO_STRIP: ProStrip; // "Pro · coming soon"; "Reading recommendations, auto tags, short summaries, and more!"; "Self-hosting? Bring your own API key!"; "/docs#api-key"; "Works with most providers, or a model you run yourself."
  export const WIKI_ARTICLE_URL: string;
  export const CC_BY_SA_URL: string; // values in Global Constraints
  ```

  `LinkCard.href` for `/docs` is passed through `resolve()` by the component, not stored resolved.

- [ ] **Step 1: Rewrite `site.test.ts` (failing).** Keep the three URL tests. Replace the rest with: `EXAMPLES` ids equal `["tags","search","extension"]` and the titles/bodies match spec §3 verbatim; `LINK_CARDS` matches the values above; `PRO_STRIP` matches the values above; a test that no string in `HERO`, `EXAMPLES`, `LINK_CARDS`, `PRO_STRIP`, `FOOTER_LINE` matches `/\bAI\b/` or `/[—–]/`.
- [ ] **Step 2: Write `app-html.test.ts` (failing):** reads `src/app.html`; asserts `<title>readmepls · save it now, actually read it later</title>`, the meta description from spec §3, a `data-theme-boot` script that sets `document.documentElement.dataset.theme` from `matchMedia("(prefers-color-scheme: dark)")` inside `try`, and preload links for `fonts/ronzino-regular.woff2` and `fonts/ronzino-medium.woff2`.
- [ ] **Step 3: Run** `pnpm exec vitest run apps/site/src/lib/site apps/site/src/app-html` → FAIL.
- [ ] **Step 4: Implement.** `site.ts` as above. `app.html`: title, meta description, OG title/description tags with the same text, preloads copied from the web `app.html`, boot script that defaults to `"light"` and never throws (no localStorage; system only). `+layout.svelte` imports the four package CSS files then `../app.css`. `app.css`: reset (`* { box-sizing; margin: 0 }`), `body { background: var(--color-bg); color: var(--color-text); font-family: var(--font-ui) }`, `.sr-only`, `.reveal`/`.is-visible` styles (opacity + translate, `var(--dur-slow)`, none under reduced motion), focus ring from `--color-ring`. No palette variables.
- [ ] **Step 5: Run** the two test files → PASS. Other site tests are expected to fail until Tasks 5–8 (old components still import deleted constants); don't fix them here.
- [ ] **Step 6: Commit.** `feat(site): theme the site with @readmepls/design`.

### Task 4: Shared demo player

**Files:**

- Create: `apps/site/src/lib/actions/playAtCenter.ts`, `apps/site/src/lib/actions/playAtCenter.test.ts`, `apps/site/src/lib/components/demo/DemoPlayer.svelte`, `apps/site/src/lib/components/demo/DemoPlayer.test.ts`, `apps/site/src/lib/components/demo/demo.css`

**Interfaces:**

- Produces: `playAtCenter(node: HTMLElement): { destroy(): void } | void`. Behavior: reduced motion or no `IntersectionObserver` → add nothing (CSS default is the last frame). Otherwise add `armed` (animations paused at frame 0), observe with `{ rootMargin: "-45% 0px -45% 0px", threshold: 0 }`, on intersect add `run` and unobserve. Exported constant `CENTER_BAND = "-45% 0px -45% 0px"`.
- Produces: `replay(node: HTMLElement): void` (same file): if `node.getAnimations` exists, for each of `node.getAnimations({ subtree: true })` set `currentTime = 0` and `play()`; otherwise no-op.
- Produces: `DemoPlayer.svelte` props `{ label: string; class?: string; bar?: Snippet; children: Snippet }`. Renders `<div class="demo {class}" use:playAtCenter>` containing a top bar (`bar` snippet + Replay button), and `<div role="img" aria-label={label}><div aria-hidden="true">{children}</div></div>`. The Replay `<button type="button" class="demo-replay">↻ Replay</button>` sits outside the `role="img"` element and calls `replay` on the `.demo` node.
- Produces: `demo.css` (imported once by `DemoPlayer.svelte` via `:global`), the timing contract every demo uses:
  - `.demo { --t: 6s }`; `.demo * { animation-duration: var(--t); animation-iteration-count: 1; animation-fill-mode: both; }`
  - Default (no class): `.demo * { animation-delay: calc(-1 * var(--t)); animation-play-state: paused; }`, which shows the last frame without JS.
  - `.demo.armed:not(.run) *`: delay 0, paused at frame 0. `.demo.run *`: delay 0, running.
  - `.demo-replay` fades in at the end of the run via its own keyframe; hidden unless `.demo.run`; under `prefers-reduced-motion: reduce` it is `display: none` and `.demo *` uses the last-frame rule regardless of class.
  - Demo bottom fade and hairline under the bar from tokens (`--color-hairline`, `--color-bg`).

- [ ] **Step 1: Write failing tests** in `playAtCenter.test.ts`, with a stub `IntersectionObserver` class that records options and exposes `trigger(isIntersecting)`, and a `matchMedia` stub:
  - `adds armed and observes with the centre band` → `classList.contains("armed")`, options `rootMargin === "-45% 0px -45% 0px"`, `threshold === 0`.
  - `adds run once the demo crosses the centre band` → after `trigger(true)`, `run` present and `unobserve` called; `trigger(false)` alone adds nothing.
  - `reduced motion leaves the last frame (no armed, no observer)`.
  - `without IntersectionObserver it leaves the last frame` (delete the global).
  - `replay restarts every animation from 0` → fake node with `getAnimations` returning two `{ currentTime: 3000, play: vi.fn() }`; both end with `currentTime === 0` and `play` called once.
  - `replay is a no-op when getAnimations is missing` → does not throw.
- [ ] **Step 2: Write failing tests** in `DemoPlayer.test.ts` (render with a children snippet via `createRawSnippet`): one element with `role="img"` and the given `aria-label`; its child has `aria-hidden="true"`; a button named "↻ Replay" exists and is not inside the `role="img"` element.
- [ ] **Step 3: Run** `pnpm exec vitest run apps/site/src/lib/actions/playAtCenter apps/site/src/lib/components/demo` → FAIL.
- [ ] **Step 4: Implement** the action, `replay`, `DemoPlayer.svelte`, `demo.css` per the interfaces. Port the bar and Replay styles from the mockup's `.demo-bar`/`.demo-replay`.
- [ ] **Step 5: Run** the same command → PASS.
- [ ] **Step 6: Commit.** `feat(site): shared demo player that starts at screen centre`.

### Task 5: Hero with the reader demo

**Files:**

- Modify: `apps/site/src/lib/components/Hero.svelte` (rewrite), `apps/site/src/lib/components/Hero.test.ts` (rewrite)
- Create: `apps/site/src/lib/components/demo/HeroDemo.svelte`, `apps/site/src/lib/components/demo/HeroDemo.test.ts`

**Interfaces:**

- Consumes: `HERO`, `APP_URL`, `WIKI_ARTICLE_URL`, `CC_BY_SA_URL` (Task 3); `DemoPlayer` (Task 4).
- Produces: `HeroDemo.svelte` (no props) and `Hero.svelte` (no props).

- [ ] **Step 1: Write failing tests.** `Hero.test.ts`: the `h1` text equals `HERO.before + HERO.highlight + HERO.after`; the highlight is in an element with class `marker-swipe`; the sub text equals `HERO.sub`; link "Open the app" → `APP_URL`; link "Self-hosting guide" → `/docs`; no element has class `reel`. `HeroDemo.test.ts`: `role="img"` element's `aria-label` mentions opening an article, a highlight and a note; the hidden text contains "The Navier–Stokes equations mathematically express momentum balance for Newtonian fluids and make use of the conservation of mass." and "Revisit before the fluids exam."; library rows include "en.wikipedia.org"; a link named "Text from Wikipedia, CC BY-SA 4.0" exists outside `role="img"`, with hrefs to the article and the license (two links, or one sentence with two links; assert both hrefs appear).
- [ ] **Step 2: Run** `pnpm exec vitest run apps/site/src/lib/components/Hero apps/site/src/lib/components/demo/HeroDemo` → FAIL.
- [ ] **Step 3: Implement.** `HeroDemo.svelte`: port the mockup's hero demo markup (library of three rows → reader slide-in → `translateY(-96px)` scroll → highlight swipe → "Highlight · Note" toolbar → note typing) and its keyframes into scoped CSS, replacing mockup variables with tokens. Wikipedia paragraphs are copied verbatim from the mockup. `Hero.svelte`: headline with the highlight span using `marker-swipe` and adding `is-drawn` on mount (marker.css handles reduced motion), sub, two buttons (ink pill and ghost pill, min-height 44px), `<HeroDemo />`, the credit line. Headline size `clamp()` from `--text-hero`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit.** `feat(site): new hero with the animated reader demo`.

### Task 6: Example rows with three demos

**Files:**

- Create: `apps/site/src/lib/components/Examples.svelte`, `Examples.test.ts`, `demo/TagsDemo.svelte`, `demo/SearchDemo.svelte`, `demo/ExtensionDemo.svelte`, `demo/examples-demos.test.ts`
- Delete: `apps/site/src/lib/components/{Features,HowItWorks}.svelte` and their tests

**Interfaces:**

- Consumes: `EXAMPLES`, `ExampleId` (Task 3); `DemoPlayer` (Task 4).
- Produces: `Examples.svelte` (no props) renders one row per `EXAMPLES` entry and picks the demo by `id` from a `Record<ExampleId, Component>`.

- [ ] **Step 1: Write failing tests.** `Examples.test.ts`: three `h3`s with the titles in order; each body text present; link "Get the extension →" → `EXTENSION_URL`; the second row has class `ex-flip`; exactly three `role="img"` elements. `examples-demos.test.ts`, one test per demo, checking the hidden text holds the sequence's anchors from spec §4b: Tags ("physics", "Add to collection", "Fluid dynamics", "Weekend reads", "cooking"); Search ("how do liquids flow", "describe the motion of viscous fluids.", "similar meaning"); Extension ("en.wikipedia.org/wiki/Navier", "Save to readmepls", "Save page", "Saving…", "Saved to your library ✓"); and each has a non-empty `aria-label`.
- [ ] **Step 2: Run** `pnpm exec vitest run apps/site/src/lib/components/Examples apps/site/src/lib/components/demo/examples-demos` → FAIL.
- [ ] **Step 3: Implement** the three demos by porting the mockup's `.ex` demo markup and keyframes (including the fixes already in it: `.ex-flip { grid-template-columns: 1.5fr 1fr }` at ≥48rem, chip `margin-right: 0` when collapsed, explicit ink keyframes on the extension button before it turns yellow, Replay `white-space: nowrap`). Rows stack below `48rem`, text first. Each row uses the existing `reveal` action on its text. Delete `Features`/`HowItWorks` and their tests.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit.** `feat(site): animated examples for tags, search and the extension`.

### Task 7: Link cards, Pro strip, nav, footer, page assembly

**Files:**

- Create: `apps/site/src/lib/components/LinkCards.svelte`, `LinkCards.test.ts`, `apps/site/src/lib/components/no-hardcoded.test.ts`
- Modify: `ComingSoon.svelte` + test, `Nav.svelte` + test, `Footer.svelte` + test, `apps/site/src/routes/+page.svelte`, `apps/site/src/routes/page.test.ts`

**Interfaces:**

- Consumes: `LINK_CARDS`, `PRO_STRIP`, `FOOTER_LINE`, `APP_URL`, `GITHUB_URL` (Task 3); `Hero`, `Examples` (Tasks 5–6).
- Produces: `+page.svelte` order: `Hero`, `Examples`, `LinkCards`, `ComingSoon`, `Footer` (`Nav` stays in the layout).

- [ ] **Step 1: Write failing tests.**
  - `LinkCards.test.ts`: two links; each link's accessible text contains its card title and cta; hrefs `APP_URL` and `/docs`; classes `card-ink` and `card-marker`.
  - `ComingSoon.test.ts`: badge, body, a link with text `PRO_STRIP.byok` → `/docs#api-key`, and the `providers` sentence; no text matches `/\bAI\b/`.
  - `Nav.test.ts`: wordmark link → `/`; "Self-hosting" → `/docs`; "GitHub" → `GITHUB_URL`; "Open the app" → `APP_URL`.
  - `Footer.test.ts`: `FOOTER_LINE` shown; "GitHub", "Self-hosting" → `/docs`, "Privacy" → `/privacy`.
  - `page.test.ts`: renders the hero `h1`, three example titles, both card titles, the Pro badge, `FOOTER_LINE`; the whole page text has no `/\bAI\b/` and no `/[—–]/`.
  - `no-hardcoded.test.ts`: every `.svelte` and `.css` under `apps/site/src` has no `#[0-9a-f]{3,8}\b` color, no `rgb(`/`hsl(` literal with numbers, and no font family names (`Ronzino`, `Fredoka`, `Plex`); and `LinkCards.svelte` and `ComingSoon.svelte` both contain `var(--color-text-on-marker)`.
- [ ] **Step 2: Run** `pnpm exec vitest run apps/site` → the new and rewritten tests FAIL.
- [ ] **Step 3: Implement.** Cards: whole card is the `<a>`; ink card uses `--color-inverse`/`--color-text-inverse` with a marker button; marker card uses `--color-marker` with `--color-text-on-marker` and an ink button; hover lift via `transform` with `var(--dur-base)`, none under reduced motion; stack below `40rem`. Port sizes and radii from the mockup. Pro strip, nav, footer from the mockup, on tokens.
- [ ] **Step 4: Run** `pnpm exec vitest run apps/site` → all PASS except `docs`/`privacy` tests if their copy assertions changed (they shouldn't yet).
- [ ] **Step 5: Commit.** `feat(site): link cards, Pro strip, nav and footer in Marker`.

### Task 8: `/docs` and `/privacy` in Marker

**Files:**

- Modify: `apps/site/src/routes/docs/+page.svelte`, `docs/page.test.ts`, `apps/site/src/routes/privacy/+page.svelte`, `privacy/page.test.ts`, `apps/site/src/lib/components/CodeBlock.svelte`
- Create: `apps/site/src/routes/copy-rules.test.ts`

- [ ] **Step 1: Write failing tests.** `copy-rules.test.ts` renders the landing, docs (with the loader data the existing docs test uses) and privacy pages; for each, every `h1`/`h2`/`h3` starts with an uppercase letter, a digit, or `readmepls`; text outside `pre`/`code` has no `/[—–]/`. Docs test: section 7 has `id="api-key"`; `<title>` via `svelte:head` is "readmepls · self-hosting" (privacy: "readmepls · privacy policy"). Update existing heading assertions to the recased text ("Self-hosting", "Privacy policy").
- [ ] **Step 2: Run** `pnpm exec vitest run apps/site/src/routes` → FAIL.
- [ ] **Step 3: Implement.** Recase headings ("1. Prerequisites", "7. AI features: on or off" stays as the setting's name per spec §Anti-goals, …), replace dashes with commas, colons or periods (humanizer rules, wording otherwise unchanged; privacy content and "Last updated" unchanged). Docs prose tidy is casing and dashes only. Restyle both pages and `CodeBlock` on tokens: `--font-mono`, `--color-surface-sunken`, code block scrollbar `scrollbar-width: thin` with the same token color as `scrollbar.css`.
- [ ] **Step 4: Run** `pnpm exec vitest run apps/site` → all PASS.
- [ ] **Step 5: Commit.** `feat(site): docs and privacy pages in Marker`.

### Task 9: Verify, build, screenshots

- [ ] **Step 1:** `pnpm test`, `pnpm typecheck`, `pnpm lint` → all clean. `pnpm --filter @readmepls/site build` → succeeds and `apps/site/build/index.html` contains `__APP_URL__`.
- [ ] **Step 2:** `docker build -f apps/site/Dockerfile .` → succeeds.
- [ ] **Step 3:** Serve the build (`pnpm --filter @readmepls/site preview`) and check with Playwright at 360×800 and 1280×900, light and dark (`emulate_media colorScheme`):
  - `document.documentElement.scrollWidth <= innerWidth` on `/`, `/docs`, `/privacy`.
  - A demo below the fold has no `run` class until scrolled so its centre band is crossed; then `run` is set; Replay shows after ~6s and restarts it.
  - With `reducedMotion: "reduce"`: no `armed`, Replay hidden, demos show the last frame.
  - With JavaScript disabled (new context): demos show the last frame.
  - No console errors, no 404s for `/fonts/`.
- [ ] **Step 4:** Screenshots (light/dark × 360/1280, landing full length plus `/docs` and `/privacy` once each) into `~/Documents/readmepls/2026-12-16-landing-marker/`: take them in `.playwright-mcp/`, `mv` them, delete `.playwright-mcp/`.
- [ ] **Step 5:** Request a whole-branch review (`superpowers:requesting-code-review`), fix findings, commit fixes as `fix:`.
- [ ] **Step 6:** Report to the owner with the screenshot folder. Don't merge: the branch waits for #66.
