/// <reference path="../pb_data/types.d.ts" />
// Plan fields are server-owned: a client may not send `tier`,
// `monthly_quota_used`, `quota_period` or `ai_key_enc` on signup or on an
// update of its own record. Only the service client (superuser, which skips
// API rules) writes them — Pro is granted in the admin UI, usage is counted
// by capture. The lock is appended to whatever rule is in place, so the
// existing owner check and public signup keep working.
// Down restores the rules as they stood before this migration.
const LOCK_CONDITIONS = [
  "@request.body.tier:isset = false",
  "@request.body.monthly_quota_used:isset = false",
  "@request.body.quota_period:isset = false",
  "@request.body.ai_key_enc:isset = false",
].join(" && ");

// The `users` rules as of 1720400000 (PocketBase defaults: public signup,
// owner-only update), captured so down can put them back exactly.
const PREVIOUS_CREATE_RULE = "";
const PREVIOUS_UPDATE_RULE = "id = @request.auth.id";

function withLock(rule) {
  // null = superuser only; leave it locked down rather than opening it up.
  if (rule === null || rule === undefined) return rule;
  // Rules come back from the JSVM as wrapped *string values, not JS strings,
  // so `=== ""` never matches without coercing first.
  const text = String(rule);
  return text === "" ? LOCK_CONDITIONS : `(${text}) && ${LOCK_CONDITIONS}`;
}

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    users.createRule = withLock(users.createRule);
    users.updateRule = withLock(users.updateRule);
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    users.createRule = PREVIOUS_CREATE_RULE;
    users.updateRule = PREVIOUS_UPDATE_RULE;
    app.save(users);
  }
);
