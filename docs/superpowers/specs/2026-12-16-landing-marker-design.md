# Landing page in Marker — design

Issue: #16 (the landing-page half; the README rewrite stays open on #16 for later).
Related: #18 (extension redesign) will reuse the shared design package this work creates.
Mockups (approved 2026-12-16): `.superpowers/brainstorm/583362-1797416780/content/hero-directions.html`
(direction A) and `full-page.html` (gitignored; the copy and layout are reproduced below).

## Intent

The marketing site (`apps/site`: landing, self-hosting docs, privacy policy) still wears the old
warm-paper look: its own palette, Fredoka, paper grain, a slot-machine word reel. The app moved to
Marker in #10. The site should look like the same product, and its copy should read like a person
wrote it. Today it is full of filler ("A reader you'll actually use: Clean, intuitive and
helpful", "For the privacy nerds out there").

## Goals

- The whole site (landing, `/docs`, `/privacy`) uses Marker: neutral grey surfaces, ink, one
  accent (highlighter yellow), Ronzino, the marker-swipe motif, sentence case, light and dark.
- Marker tokens and fonts come from one place shared with the web app, so the site cannot drift
  again.
- Landing copy is rewritten: concrete, plain, every claim true of the app today.
- Mobile first: usable and uncluttered at 360px, no horizontal overflow, tap targets ≥ 44px.

## Non-goals

- The README rewrite and fresh README screenshots (#16, later, after the extension work).
- The extension redesign (#18). It only benefits from the shared package.
- New pages, pricing, sign-up flows, analytics, a blog.
- Content changes to the privacy policy beyond headings and tidying (it is a legal text).

## Anti-goals

- Copy that claims anything the app doesn't do, or invents a first-person story for the owner.
- The word "AI" anywhere in the landing copy (app-wide rule). Pro is described by what it does.
  My call on scope: `/docs` keeps naming settings as they appear in `.env` (`AI_PROVIDER`), and
  `/privacy` keeps its provider disclosure, since that is legal text and must stay accurate.
- A second copy of the Marker palette inside the site.
- Marketing filler: generic claims ("powerful", "everything you need"), stats blocks, Title Case
  headings, triads for rhythm, em dashes.
- Browser-default scrollbars (owner rule: never the default scrollbar).

## Constraints

- The site is a separate, prerendered SvelteKit app (`adapter-static`), served by nginx in its own
  Docker image (`apps/site/Dockerfile`), deployed via `compose.site.yml`. `APP_URL` is baked as a
  sentinel and rewritten at container start (`$lib/site.ts`); keep that mechanism.
- `/docs` inlines `compose.yml` and `.env.example` at build time; keep that.
- No Tailwind or shadcn in the site: plain component CSS on tokens, as today.
- Repo rules apply: TDD (site has Vitest component tests that assert copy; update them first),
  Conventional Commits, no hardcoded colors or font names in components (tokens only).
- Demo content must be text we may reuse (the Wikipedia excerpt, credited under CC BY-SA 4.0).

## Approaches considered

1. **Shared design package (chosen).** Move Marker's `tokens.css`, the Ronzino `@font-face` rules
   with the font files, and `marker.css` out of `apps/web` into a workspace package; web and site
   import it, and the extension can later. One source of truth, as CLAUDE.md requires. Costs a
   careful move in the web app (imports, tests reading files by path, Dockerfiles).
2. **Site imports the web app's files by relative path.** Fastest, nothing moves, but one app
   depends on another app's internals, and the site's Docker build must copy parts of `apps/web`.
3. Dropped: a duplicated Marker palette in the site (that is how it drifted); Tailwind + shadcn in
   the site (too heavy for a static page).

The owner picked approach 1.

## Design

### 1. `packages/design` (shared Marker foundation)

- New workspace package `@readmepls/design` (ships source like `core`/`types`, no build step).
  Contents moved from `apps/web/src/lib/styles/`: `tokens.css`, `fonts.css`, `marker.css`, plus
  the Ronzino `.woff2` files and `ronzino-OFL.txt` from `apps/web/static/fonts/`. IBM Plex Mono
  moves too (tokens reference it).
- Font URLs stay `/fonts/...` with the existing `<link rel="preload">` tags (my call): each app
  serves the package's font folder at `/fonts` (copied into its static output at build), so the
  web app's font tests and preloads keep working unchanged.
- The tests that guard these files (`tokens.test.ts`, `fonts.test.ts`, `marker.test.ts`,
  `motion.test.ts`, `theme-scope.test.ts`, `retired-tokens.test.ts`, the tokens parts of
  `reading.test.ts` and `breakpoints.test.ts`) move with them or repoint their paths. They must
  keep passing unchanged in substance.
- What stays in `apps/web`: `reading.css` (reader only), `shadcn-bridge.css`, `app.css`.
- The web app imports from the package. One branch for the whole job (my call): the package
  commits come first, then a checkpoint (web tests, typecheck, lint, a browser check of fonts in
  both themes, and both Docker images building) before any site work starts. Everything merges to
  `develop` together at the end.

### 2. Site theming

- The site imports `@readmepls/design` tokens, fonts and marker styles; its own palette, Fredoka
  (`@fontsource-variable/fredoka`), the paper grain and `hero.png` are removed.
- Light and dark follow the visitor's system setting, with a light/dark toggle in the header
  left of "Self-hosting" (owner's request, 2026-12-16). The choice is remembered in
  `localStorage` and wins over the system setting.
  Because Marker's dark tokens are scoped to `[data-theme="dark"]`, a tiny inline script in
  `app.html` sets `data-theme` from `prefers-color-scheme` before paint, mirroring the web app's
  boot script, with a no-JS fallback to light.
- Scrollbars: the site has no ScrollArea component. The page scrollbar and the docs code blocks
  use the same themed, thin, token-colored scrollbar as the web app's page (`scrollbar-width:
thin; scrollbar-color` from tokens). Where the web app's `app.css` rule is reusable, move it
  into the package so both apps share it (builder's call on the exact split).
- The existing `reveal` scroll-in action stays (it already respects reduced motion), restyled.
  The highlighted phrase in the hero headline draws in with the marker swipe on load, and renders
  already drawn under reduced motion (marker.css already handles this).

### 3. Landing page (approved layout, direction A)

```
nav      readmepls                        Self-hosting · GitHub · [Open the app]
hero     Save it now. Actually read it later, pls.  ("Actually read it" marker-highlighted)
         sub line · [Open the app] [Self-hosting guide]
         animated reader demo (see 4)
examples three rows, text beside an animated demo (alternating sides):
         Tags and collections · Search by meaning · Save from Chrome
section  two big clickable cards: [readmepls.com · Open the app →] [Self-hosting guide · Host it yourself →]
         Pro · coming soon strip
footer   readmepls · actually read it. pls.        GitHub · Self-hosting · Privacy
```

Approved copy (verbatim; sentence case; no em dashes):

- Hero headline (owner's wording): "Save it now. Actually read it later, pls." ("Actually read it"
  marker-highlighted; my call, matching the earlier pattern)
- Hero sub (owner's wording, verbatim): "Save your favorite articles, YouTube videos, X threads,
  and more in a beautiful and easy to use reader."
- Hero buttons: "Open the app" → `APP_URL`; "Self-hosting guide" → `/docs`.
- Nav: wordmark (links home), "Self-hosting" → `/docs`, "GitHub" → `GITHUB_URL`, "Open the app"
  button → `APP_URL`.
- "What it does" is gone (owner): no section heading and no cards. In its place come three
  example rows, each a short title and line of text beside an animated demo (see 4). The text
  sits left, right, left; on phones it stacks above the demo.
  - "Tags and collections": "Tag what you save and keep related reads together."
  - "Search by meaning": "Search finds the exact words, and also passages that say the same thing
    differently."
  - "Save from Chrome": "The extension saves the page you're on without opening the app." plus a
    "Get the extension →" link to `EXTENSION_URL`.
  - Dropped with the cards: "More than articles" (transcripts, threads, paywall fallback) and "It
    remembers your place". The hero sub still names YouTube videos and X threads.
- After the examples (owner's request: "more character"): two big clickable cards side by side
  (stacked on phones), no section heading. The whole card is the link.
  - Card 1: title "readmepls.com", button "Open the app →" → `APP_URL`. Ink background, marker
    button.
  - Card 2: title "Self-hosting guide", button "Host it yourself →" → `/docs`. Marker (yellow)
    background, ink button.
  - Colours, the hover lift (none under reduced motion) and the arrow are my calls. Text on yellow
    always uses `--color-text-on-marker`, so it stays dark in both themes.
- Pro strip: badge "Pro · coming soon", text "Reading recommendations, auto tags, short summaries,
  and more!" Under it, a small muted line: "Self-hosting? Bring your own API key!" (link to the
  API-key step in `/docs`) followed by "Works with most providers, or a model you run yourself."
  That second sentence is the owner's provider selling point (placement and wording my call,
  since its card went away). It is only true once #66 ships (see Ordering).
- Footer: wordmark, "actually read it. pls.", links "GitHub", "Self-hosting", "Privacy".
- `<title>`: "readmepls · save it now, actually read it later"; meta description: "readmepls turns
  links into clean pages you can read, highlight and search. Free to use, or host it yourself."

Removed: the word reel, the `TAGLINE`/`REEL_WORDS`/`STEPS` constants, the "How it works" section,
the old "Coming soon · Pro" band copy mentioning AI.

Layout at 360px: everything stacks; the hero headline scales down with a clamp; example rows stack (text
above demo) below ~760px; the two link cards stack on phones.

### 4. Hero demo (animated, replaces the screenshot)

Owner's request: instead of a static article, an animated preview where an article opens,
scrolls a little, and a highlight and a note get created. Approved mockup: `full-page.html`.

- Built in HTML and CSS inside the site (one component), not a video or GIF, so it follows the
  visitor's theme through tokens and stays sharp. It is a drawing of the reader, not the live app.
- Plays once, in about 6s (owner: faster, no loop): a small library list (three items: the demo
  article plus two made-up titles, a YouTube video and an X thread) → the first row is pressed →
  the reader slides in → the text scrolls a little → a sentence gets the marker swipe → a small
  "Highlight · Note" toolbar appears and "Note" is pressed → a note opens under the paragraph and
  types itself. It then stops on that last frame.
- A "↻ Replay" button (top right of the demo bar) appears when it finishes and restarts it.
- No card or white box (owner): the demo sits directly on the page background, with only a
  hairline under its small top bar and a soft fade at the bottom edge.
- Demo text (owner's pick): the opening paragraphs of Wikipedia's "Navier–Stokes equations",
  verbatim, pronunciation guide dropped. Highlighted sentence: "The Navier–Stokes equations
  mathematically express momentum balance for Newtonian fluids and make use of the conservation
  of mass." Note: "Revisit before the fluids exam." (my call). The library row shows the title
  and "en.wikipedia.org"; the other two rows are made-up titles.
- Wikipedia text is CC BY-SA 4.0, so the demo carries a small visible credit, "Text from
  Wikipedia, CC BY-SA 4.0", linking to the article and the license.
- `prefers-reduced-motion`: no animation and no Replay button; it shows the final frame (reader,
  highlight, note).
- Accessible as one image: `role="img"` with an `aria-label` describing the sequence; the inner
  text is hidden from screen readers.
- Mobile: same sequence, smaller type and padding; no horizontal overflow at 360px.
- It starts when it reaches the middle of the screen, not when it first peeks in (owner).
  IntersectionObserver with `rootMargin: "-45% 0px -45% 0px"`: it fires once any part of the demo
  crosses the middle 10% band of the viewport. A demo already in that band on load starts
  straight away.
- This removes the screenshot capture work: no images to commit and no capture script.

### 4b. Example demos (same rules as the hero demo)

Each plays once, about 6s, when it reaches the middle of the screen, then stops on its last frame with a
"↻ Replay" button. Same reduced-motion rule (show the last frame, no Replay), same `role="img"`
plus `aria-label`, no card around the demo itself, tokens only. Built so the three demos and the
hero demo share one small player (start at screen centre, Replay, reduced motion); each demo only adds
its own markup and keyframes. Sequences (from the approved mockup):

- **Tags and collections:** a small library list (the Wikipedia article and one made-up YouTube
  item tagged "cooking"). The first row is pressed, a tag field types "physics" and turns into a
  yellow chip, an "Add to collection" menu opens with "Fluid dynamics" and "Weekend reads",
  "Fluid dynamics" is picked, and a "Fluid dynamics" collection chip appears on the row.
- **Search by meaning:** the search box types "how do liquids flow". One result appears, the
  Wikipedia article, with "describe the motion of viscous fluids." swiped in marker, then a small
  "similar meaning" label. The query shares no words with the passage, which is the point.
- **Save from Chrome:** a minimal browser bar showing the Wikipedia URL, a page skeleton with the
  title, and the readmepls toolbar icon. The icon is pressed, the extension popup drops down
  ("Save to readmepls", page title and domain, a "Save page" button), the button is pressed,
  reads "Saving…", then turns yellow with "Saved to your library ✓". This shows the Marker
  version of the popup that #18 will build; the current popup's flow is the same.
- The "similar meaning" label and the popup wording are drawings of the product, chosen by me;
  if the real UI differs when this ships, the demo follows the real UI.

### 5. `/docs` and `/privacy`

- Same Marker look, nav and footer as the landing page; sentence-case headings ("Self-hosting",
  "Privacy policy", "Who this covers", …).
- `/docs` wording is tidied with the humanizer rules (it's already plain; mostly casing and the
  odd dash). Steps, commands and the inlined files are unchanged.
- `/privacy` keeps its content; only headings are recased and dashes replaced. "Last updated"
  changes only if the content changes (it shouldn't).

## Ordering

- The landing branch can be built and previewed now, but it merges to `develop` only after #66
  (provider choice and self-hosted models) has merged, so the Pro strip's provider claim is
  true on the day it ships. #66 gets its own design and plan.
- If #66 ships with a narrower set of providers than "most", the sentence is adjusted to match
  before merge.

## Left to the builder

- Exact component split inside `apps/site` and the CSS for each section, using tokens only.
- Exact keyframe timings and easing for the demo.
- Where the themed-scrollbar rule lives (package vs per app), as long as both apps get it.
- Site tests: update existing copy assertions first; adding a sentence-case guard like the web
  app's is welcome.
- OG/Twitter tags for the landing page (an OG image is nice-to-have, not required).

## Done when

- `packages/design` exists, the web app uses it, and every web test, typecheck, lint and a browser
  check (fonts load, both themes) pass as before; both Docker images build.
- The site has no Fredoka, no old palette, no reel; it renders the approved layout and copy in
  light and dark, at 360px and desktop, with the animated demo (and its reduced-motion frame).
- `/docs` and `/privacy` match.
- Screenshots of the result (light/dark × phone/desktop) saved to
  `~/Documents/readmepls/<date>-landing-marker/` for the owner's review.
