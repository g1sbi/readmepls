// account_delete.pb.js — after a user record is deleted, deal with their jobs.
// Everything else the user owns goes by relation cascade (migration
// 1720600000_user_cascade.js), but `jobs.user` is a plain text field, so no
// cascade reaches it. Runs only once the user delete has committed, so a
// rejected or failed delete leaves the jobs alone.
//
// Jobs are shared per URL (unique index on jobs.canonical_url): when another
// user captures a URL that already has a job, their insert is swallowed and
// their article waits on this user's job, and later relies on it for Retry
// (/api/retry resets the existing job for a URL; it never creates one). So
// any job, whatever its status, whose URL another user also saved is handed
// to that user (oldest such article) instead of deleted. Only a job whose URL
// nobody else saved is deleted. A running job deleted under the worker is
// fine: the worker treats the vanished job and articles as done.
//
// Everything is inline in the callback: Goja does not expose top-level
// hook-file functions to callbacks (see single_account.pb.js).

onRecordAfterDeleteSuccess((e) => {
  const id = e.record.id;
  const jobs = e.app.findRecordsByFilter("jobs", "user = {:id}", "", 0, 0, {
    id,
  });
  for (const job of jobs) {
    const sharers = e.app.findRecordsByFilter(
      "articles",
      "canonical_url = {:url} && user != {:id}",
      "created",
      1,
      0,
      { url: job.getString("canonical_url"), id },
    );
    if (sharers.length > 0) {
      job.set("user", sharers[0].getString("user"));
      e.app.save(job);
    } else {
      e.app.delete(job);
    }
  }
  e.next();
}, "users");
