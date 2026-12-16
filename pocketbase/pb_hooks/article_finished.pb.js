// article_finished.pb.js — records when an article was first finished, in
// `articles.finished_at`. Only ever fills an empty date, so a reread (progress
// drops and climbs again) keeps the first one. Clients can't send the field:
// migration 1721000000_articles_finished_at.js locks it in the API rules.
//
// 0.98 is FINISHED_THRESHOLD in packages/core/src/library/progress.ts; the hook
// can't import it, and article-finished.test.ts fails if the two drift apart.
// It is repeated because Goja does not expose top-level constants to callbacks
// (see single_account.pb.js).

onRecordCreate((e) => {
  if (
    e.record.getFloat("progress") >= 0.98 &&
    !e.record.getString("finished_at")
  ) {
    e.record.set("finished_at", new DateTime());
  }
  e.next();
}, "articles");

onRecordUpdate((e) => {
  if (
    e.record.getFloat("progress") >= 0.98 &&
    !e.record.getString("finished_at")
  ) {
    e.record.set("finished_at", new DateTime());
  }
  e.next();
}, "articles");
