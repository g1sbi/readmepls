/// <reference path="../pb_data/types.d.ts" />
// `jobs.ai` says whether the worker runs the AI provider for this job. The
// capture route sets it: true on self-hosted (the operator's provider), false
// on hosted. A job without it extracts and stores the page only.
// Every job created before this migration ran AI, so existing jobs are marked
// as AI jobs: a queued or later-retried job keeps the behaviour it was created
// with. (PocketBase can't tell hosted from self-hosted here; the hosted
// service has no production data yet.)
migrate(
  (app) => {
    const jobs = app.findCollectionByNameOrId("jobs");
    jobs.fields.add(new Field({ name: "ai", type: "bool" }));
    app.save(jobs);
    app.db().newQuery("UPDATE jobs SET ai = TRUE").execute();
  },
  (app) => {
    const jobs = app.findCollectionByNameOrId("jobs");
    jobs.fields.removeByName("ai");
    app.save(jobs);
  },
);
