# Reading stats on the profile (#35)

Status: approved by the owner 2026-12-16. Design and plan in one file; delete once merged.

## Why

The profile is "you as a reader" (#33). Today it shows only an email, a plan and account
buttons. Stats come first, and goals (#15) and recaps (#37) build on the same data.

## What

- **Finish date.** `articles.finished_at`, set by PocketBase the first time progress reaches
  `FINISHED_THRESHOLD` (0.98). Rereading never changes or clears it. Clients can't write it.
- **Profile.** Finished, minutes read, saved and started; this week against last week; share
  finished; longest read; top sites; top tags.
- **Server-side.** `GET /api/stats?tz=<IANA zone>` returns every number, so a native app shows
  the same ones.

Non-goals: goals and streaks (#15), charts, history beyond last week, backfilling finish dates
(owner: there is no production data).

## Calls made

- Weeks start on Monday in the reader's own time zone (the browser sends it; UTC if absent).
- "Started" is opened but not finished; it has no date, so no weekly figure.
- Minutes are the `read_time` of finished articles. Archived articles count; deleted ones don't.
- Top sites and tags rank by saved articles, five each. Tags are the reader's own, not automatic ones.
- "Finished" follows `finished_at`. The library's Finished filter follows current progress, so an
  article being reread counts here and not there.

## Approaches

1. **Read rows as the user, compute in a pure function (picked).** API rules enforce isolation,
   the maths is tested without a database, and it matches how facets work.
2. SQL in a PocketBase hook: faster on huge libraries, but isolation and time zones would be
   hand-written in Goja.
3. Compute in the browser: a native app would need a second implementation.

## Plan

- [ ] **1. Finish date.** Migration `1721000000_articles_finished_at.js` (date field; create and
      update rules refuse `finished_at`), hook `article_finished.pb.js`. Test against a real
      PocketBase: set at the threshold and not below, survives a reread, client can't write it.
- [ ] **2. Numbers.** `ReadingStats` schema in `types`; `computeReadingStats(input, now, timeZone)`
      and `fetchReadingStats(pb, now, timeZone)` in `core/src/stats`. Tests: week edges in a
      non-UTC zone, missing content, ties, empty library, tenant isolation.
- [ ] **3. Route.** `GET /api/stats`: 401 signed out, 400 on an unknown zone.
- [ ] **4. Profile.** `ReadingStats.svelte`: loading, empty, failed with retry, loaded. Check at 360px.
