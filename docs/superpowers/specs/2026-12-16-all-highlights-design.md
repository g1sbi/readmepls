# All your highlights in one place (#36)

Status: approved by the owner 2026-12-16. Design and plan in one file; delete once merged.

## What

- `/highlights`, linked from the profile: every highlight and note, newest first, 30 at a time.
- Each entry shows the text in its colour, the note, the article, site and date. It links to
  `/read/<article>?highlight=<id>`, which opens the article at that highlight.
- Opening this way leaves reading progress alone until the reader scrolls.
- If the highlight can't be found, the article opens at the saved place and says so.

Non-goals: search, colour filter, editing or deleting from this page.

## Approaches

1. **Query PocketBase from the page (picked).** Like home and collections; API rules isolate users,
   and a native app can run the same query.
2. A SvelteKit endpoint: another hop with nothing to add, since nothing is computed.
3. Group by article: reads well for one article, but breaks "newest first".

## Plan

- [x] **1. List.** `loadHighlightPage(pb, page)`, shared `parseHighlight`, isolation test.
- [x] **2. Reader.** `?highlight=` opens there, holds progress, reports a missing highlight.
- [x] **3. Page.** Loading, empty, failed with retry, show more; link on the profile. Check at 360px.
