/// <reference path="../pb_data/types.d.ts" />
// Deleting an account removes everything the user owns. Every per-user
// collection's `user` relation cascades, and their children already cascade
// from those (article_tags/collection_items/highlights → article,
// collection_items → collection), so one users.delete() clears the lot.
// `jobs.user` is plain text, so jobs are cleared by
// pb_hooks/account_delete.pb.js instead. Shared `content`, `embeddings` and
// `sources` carry no user relation and are untouched.
// article_tags.tag is required, so it cascades too: otherwise deleting a
// user's tags fails whenever an article_tag still points at one, and the
// user delete then depends on which cascade runs first. Links are also
// limited to the caller's own tags, so no one can attach their article to
// someone else's tag and block that user's account delete.
// A user may delete only their own record.
// Down turns the cascades back off and restores the rules as they stood.
const PER_USER = [
  "articles",
  "tags",
  "highlights",
  "collections",
  "source_favorites",
];

const DELETE_RULE = "id = @request.auth.id";
const OWN_LINK_RULE =
  "article.user = @request.auth.id && tag.user = @request.auth.id";
// On update, `tag` and `article` are the stored values; a new tag or article
// arrives in the body, and must also be the caller's own.
const OWN_LINK_UPDATE_RULE =
  `(${OWN_LINK_RULE}) && ` +
  "(@request.body.tag:isset = false || @request.body.tag.user = @request.auth.id) && " +
  "(@request.body.article:isset = false || @request.body.article.user = @request.auth.id)";
// The article_tags create/update rule as of 1718900000_init.js.
const PREVIOUS_LINK_RULE = "article.user = @request.auth.id";
// The `users` delete rule as of 1720500000 (the PocketBase default),
// captured so down can put it back exactly.
const PREVIOUS_DELETE_RULE = "id = @request.auth.id";

function setCascade(app, value) {
  for (const name of PER_USER) {
    const col = app.findCollectionByNameOrId(name);
    col.fields.getByName("user").cascadeDelete = value;
    app.save(col);
  }
}

function setArticleTags(app, cascade, createRule, updateRule) {
  const col = app.findCollectionByNameOrId("article_tags");
  col.fields.getByName("tag").cascadeDelete = cascade;
  col.createRule = createRule;
  col.updateRule = updateRule;
  app.save(col);
}

migrate(
  (app) => {
    setCascade(app, true);
    setArticleTags(app, true, OWN_LINK_RULE, OWN_LINK_UPDATE_RULE);
    const users = app.findCollectionByNameOrId("users");
    users.deleteRule = DELETE_RULE;
    app.save(users);
  },
  (app) => {
    setCascade(app, false);
    setArticleTags(app, false, PREVIOUS_LINK_RULE, PREVIOUS_LINK_RULE);
    const users = app.findCollectionByNameOrId("users");
    users.deleteRule = PREVIOUS_DELETE_RULE;
    app.save(users);
  }
);
