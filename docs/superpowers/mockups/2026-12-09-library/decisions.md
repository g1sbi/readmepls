# Library mockup — Gate 5a decisions

Approved by the owner on 2026-12-09. Mockup: `library.html` (captures alongside it, 360 and 1280, light and dark, plus the sort menu).
Tasks 4 and 5 of plan 5 build to this file; where it differs from the plan, this file wins.

1. The collections section leaves the library page. The Collection filter facet stays.
2. Card order: source pill and ⋯ menu on one row, then title (clamped to 3 lines), excerpt (clamped to 2 lines, only when present), then the meta line with tags.
3. The meta line separates its facts with spacing (a column gap), not " · ". This matches the reader's `ArticleMeta`. It overrides the plan's "joined by ' · '".
4. In progress: a 3px marker-yellow line flush with the card's bottom edge, on a sunken track.
5. Finished: "Read" leads the meta line; no progress line.
6. Processing: the URL (without scheme) as the title, two skeleton lines, "Saving…" in the meta line, and the indeterminate marker line at the bottom edge (static half-filled under reduced motion). No link.
7. Failed: the failure reason in muted text, then a small outlined secondary "Retry" pill (icon + label), left-aligned. The card opens the reader.
8. Partial: a small marker-yellow dot plus "Partial" leads the meta line. No inline Retry.
9. Archived: a transparent card (hairline outline only, no surface fill) with a muted title; "Archived" leads the meta line.
10. A card with no source: the top row holds only the ⋯ button.
11. Toolbar on phones: Filters and the sort trigger stay on one row; the article count wraps below.
12. Sort menu: the eight sorts in sentence case as radio items, the current one marked with a dot.

Values from the mockup to carry over: title 17px / 1.3 / medium; excerpt 14px / 1.45 muted; meta 13px subtle with tabular numbers; card padding 14px 16px 16px; card radius `--radius-lg`; grid gap 12px with a 280px minimum column; tags as `#name` with the `#` in the subtle tone.
