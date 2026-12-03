# Tags: tag line + picker, and Delete on a failed article

**Date:** 2026-12-03
**Issues:** #29 (tags design pass), #32 (Delete on a failed article). Both
came out of the gate-4 review of the design foundation (#10).
**Mockups:** `docs/superpowers/mockups/2026-12-03-tags/`:
`tags-direction.html` shows the three directions (B was chosen), and
`tags-picker.html` shows the approved picker spacing.

## Why

- **Tags.** `TagEditor.svelte` still looks like the pre-Marker app: gray
  filled chips, a bare `×` glyph and an underlined `add tag…` field. It also
  draws the editor twice on phones (article meta and the More sheet). The
  owner said it "very much still looks like the old one."
- **Delete.** A failed article in the reader offers only Retry and Open
  original. On phones a failed article has no reader bar, so the reader gives
  no way to delete it.

## Decisions (made with the owner)

- **Direction B, "quiet tag line + picker".** At rest, tags are plain text
  in the meta's voice: `#optics #turbulence`, then a `+ Tag` trigger. There
  are no pills and no `×`. Editing happens in a picker.
- **Split into two shared components.** `TagLine` is for display and
  `TagPicker` is the editor. Every place that shows tags composes these two.
- **Scope (b).** The reader gets the full treatment. Library cards switch
  their tag badges to `TagLine` but still show what they show today: AI tags,
  for Pro users only, display-only. Showing manual tags on cards is out of
  scope (a feature, not a restyle).
- **Picker spacing (approved v3).** Every row shares one inset. The search is
  the popover's top row with a hairline under it, and the lists have small
  group labels.

## Components

### `TagLine.svelte` (`$lib/components/tags/`)

Display only. It never loads data.

- **Props:**
  - `names: string[]`
  - `max?: number`: tags beyond `max` collapse into a muted `+N`
  - `trailing?: Snippet`: an optional trailing trigger
- **Rendering:**
  - Each tag is `#name`, with the `#` in `--color-text-muted` and the name in
    `--color-text`, at `--text-sm`.
  - The line wraps, with a horizontal gap of `--space-3`.
  - Tokens only, with no hardcoded colors or fonts. Dark mode comes from the
    tokens.
- **Empty:** with no names and no `trailing`, it renders nothing. With no
  names and a `trailing`, it renders only the trailing trigger.

### `TagPicker.svelte` (`$lib/components/tags/`)

The editor's content, mounted inside a popover or a sheet. It is built on
the installed shadcn `ui/command` and doesn't know where it is mounted.

- **Props:**
  - `onArticle: TagOption[]`
  - `all: TagOption[]`, where `TagOption = { id, name, count }`
  - `onToggle(tag: TagOption, on: boolean)`
  - `onCreate(name: string)`
  - `error: string | null`
  - `loading: boolean`
- **Layout (approved v3):**
  - The search row is full width and 44px tall, with a magnifier icon and a
    hairline under it. Placeholder: "Find or create a tag", or "Create your
    first tag" when `all` is empty.
  - The list area has 6px padding. Rows have 10px inner padding, so the
    search icon, the checkboxes and the `+` share one 16px inset. Rows are
    36px tall, or 44px under `(pointer: coarse)`. Row corners are 10px, inside
    the 16px popover corner.
  - Each row has a 16px checkbox (ink fill when ticked, a `--color-border-strong`
    ring when not), the name, and a right-aligned count in muted tabular
    numerals.
  - Group labels ("On this article", "Your tags") are small and muted. A
    full-bleed hairline separates the groups.
  - The list scrolls inside a maximum height (about 320px on desktop; the
    sheet's own height on phones).
- **Empty search:** "On this article" (ticked), then "Your tags" (not
  ticked) by count, highest first.
- **Typing:** the rows that match, with names that start with the query
  before names that merely contain it. Ticked and unticked rows keep their
  groups.
- **"Create `<query>`" row:** shown only when no tag's slug equals the
  query's slug. Slugs use `slugify`, the same as `addTag` today.
- **Enter:** if a tag's slug equals the query's slug, tick that tag;
  otherwise create the query. Enter does nothing if the query is empty.
- **Error:** `error` shows inline under the search as `role="alert"` text,
  styled like the reader's existing `.delete-error`.
- **Loading:** while `loading`, the lists show a skeleton. The search stays
  usable.

### `ArticleTags.svelte` (`$lib/components/reader/`)

What the reader composes.

- It is `TagLine` plus a `+ Tag` trigger: a ghost text button with a plus
  icon and a 44px hit area. Tapping any tag in the line also opens the picker.
- **Desktop:** the picker opens in a shadcn `ui/popover` anchored to the
  trigger.
- **Phone:** the picker opens in `ui/BottomSheet`, titled "Tags" with an ink
  "Done" button in the header. The breakpoint uses the shell's existing
  breakpoint query.
- **Closing:** Escape, clicking outside, or "Done" closes the picker. Focus
  returns to the trigger.
- **Data:** it owns the picker's data through the tags module (see Data):
  `onArticle` comes from the reader's existing `manualTags`, and `all` loads
  the first time the picker opens.

### Where they mount

| Place                     | Before                       | After                                                                                           |
| ------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `ArticleMeta` (reader)    | `TagEditor`                  | `ArticleTags`                                                                                   |
| `ReaderMoreSheet` (phone) | "Tags" heading + `TagEditor` | One "Tags" row showing a `TagLine`; tapping it closes the More sheet and opens the picker sheet |
| `ArticleCard` (library)   | `Badge variant="tag"` loop   | `TagLine` with `max={3}`, no trailing trigger                                                   |

`TagEditor.svelte` is deleted. The dev component sheet
(`routes/dev/components/sections/Controls.svelte`) swaps its tag `Badge` for
a `TagLine`, and the now-unused `Badge` `tag` variant is removed.

## Behavior

- **Changes apply immediately.** Ticking or unticking updates the tag line
  at once. The write happens in the background. "Done" and clicking outside
  only close the picker.
- **Creating a tag** adds it to the article (ticked) and to "Your tags",
  then clears the search.
- **Failures:** if a write fails, the tick or the new tag reverts and
  `error` is set to "Couldn't save that tag. Try again." The error clears on
  the next successful action or when the picker closes.
- **Tag names keep the case they were typed in.** Duplicates are prevented
  by slug.
- **Motion:** the popover and the sheet use the existing motion tokens and
  honor reduced motion. Nothing new is added.

## Data

A small module, `$lib/tags/`, takes the tag reads and writes out of
`routes/read/[id]/+page.svelte`. It is tested with PocketBase mocked.

- `addTag(pb, articleId, name)` / `removeTag(pb, linkId)`: today's logic,
  moved here unchanged (find or create by slug, then link with
  `source: "manual"`).
- `loadTagCounts(pb)`: one `getFullList` on `tags` for the user, plus one
  `getFullList` on `article_tags` with `filter: source = "manual"` and
  `fields: "tag"`. Counts are tallied in the browser and returned as
  `TagOption[]`. There is no migration and no view collection; a personal
  library is small enough for this.
- PocketBase API rules stay the security boundary. Both collections are
  already scoped to the user, and filters use placeholders (`pb.filter`).

## Delete on a failed article (#32)

- `ExtractionNotice` gains an optional `onDelete`.
- When `status === "failed"` and `onDelete` is set, the actions row is
  **Retry · Open original · Delete**. Delete is last and uses
  `Button variant="destructive" size="sm"` with a `Trash2` icon.
- Partial articles never show Delete: they already have the bar and the
  "⋯" menu.
- The reader page passes `onDelete={() => (confirmingDelete = true)}`. This
  is the existing `ConfirmAction` flow: confirm, then `deleteArticle`, then
  back to the library. There is no new delete logic.
- The confirm copy moves to sentence case: title "Delete this article?",
  button "Delete".
- At 360px the three buttons wrap onto two lines (the row already allows
  wrapping). Tap targets stay at 44px.

## Testing (TDD: each test fails first)

- **`TagLine`:**
  - renders `#name` tokens;
  - `max` collapses the extra tags into `+N`;
  - renders the `trailing` snippet;
  - renders nothing when there are no names and no `trailing`.
- **`TagPicker`:**
  - with an empty search, the group order and sorting by count;
  - prefix matches come before contains matches;
  - "Create" is shown only when no slug matches;
  - Enter ticks an exact match or creates the query;
  - `onToggle` and `onCreate` are called with the right arguments;
  - the error and loading states render.
- **The tags module:**
  - slug dedupe on add;
  - the counts tally;
  - errors are thrown for the caller to revert.
- **`ArticleTags`:**
  - a popover on desktop and a sheet on phones;
  - tapping a tag opens the picker;
  - Escape returns focus to the trigger;
  - a failed toggle reverts the line and shows the error.
- **`ReaderMoreSheet`:** the "Tags" row shows the line and opens the picker.
- **`ArticleCard`:** shows AI tags through `TagLine` with `+N`.
- **`ExtractionNotice`:** Delete shows on a failed notice with `onDelete`
  and calls it; it never shows on a partial notice.
- **Reader page:** Delete on the failed notice opens the confirm dialog,
  with the sentence-case copy.
- **Guard:** no source still imports `TagEditor`.
- **Real browser:** check at 360, 390 and 1280, in light and dark, across
  the reader header, the More sheet, the library card and a failed article.
  No horizontal overflow.

## Out of scope

- Manual tags on library cards (scope (c)).
- The library filter drawer's tag chips. They are filter toggles, a
  different control.
- Renaming, merging or deleting tags globally.
- Navigating from a tag to a filtered library.
- #7 (the library-card delete bug for failed extractions).
