/// <reference path="../pb_data/types.d.ts" />
// A job is AI spend that the hosted quota counts, so only the service client
// (superuser) may enqueue one. The capture route enqueues through the service
// client; a signed-in user creating jobs directly would skip the quota.
// Down restores the user-scoped rule from 1719200001_jobs_create_rule.js.
const PREVIOUS_CREATE_RULE = '@request.auth.id != "" && user = @request.auth.id';

migrate(
  (app) => {
    const jobs = app.findCollectionByNameOrId("jobs");
    jobs.createRule = null;
    app.save(jobs);
  },
  (app) => {
    const jobs = app.findCollectionByNameOrId("jobs");
    jobs.createRule = PREVIOUS_CREATE_RULE;
    app.save(jobs);
  }
);
