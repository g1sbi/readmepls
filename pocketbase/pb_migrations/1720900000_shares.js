/// <reference path="../pb_data/types.d.ts" />
// A share is a public card for one article, opened by an unguessable token.
// Rules here only govern the owner's own access: nothing is readable by
// anyone else, anonymous included. The public card is served by a SvelteKit
// route that looks the token up with the service client.
// `createRule` is null (superuser only) so the server decides the token and
// checks the article is shareable; the owner may only toggle what the card
// includes or delete it. token/user/article are locked on update, including
// their `field+`/`field-` modifier forms, which `:isset` also catches.
// Both relations cascade: deleting the article or the account removes the
// share. One share per article, one article per token.
// Down drops the collection.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId("users");
    const articles = app.findCollectionByNameOrId("articles");
    const shares = new Collection({
      type: "base",
      name: "shares",
      fields: [
        { name: "token", type: "text", required: true },
        { name: "user", type: "relation", required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
        { name: "article", type: "relation", required: true, collectionId: articles.id, maxSelect: 1, cascadeDelete: true },
        { name: "include_highlights", type: "bool" },
        { name: "include_notes", type: "bool" },
        { name: "created", type: "autodate", onCreate: true, onUpdate: false },
        { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
      ],
      indexes: [
        "CREATE UNIQUE INDEX idx_shares_token ON shares (token)",
        "CREATE UNIQUE INDEX idx_shares_article ON shares (article)",
      ],
      listRule: "user = @request.auth.id",
      viewRule: "user = @request.auth.id",
      createRule: null,
      updateRule:
        "user = @request.auth.id && @request.body.token:isset = false && @request.body.user:isset = false && @request.body.article:isset = false",
      deleteRule: "user = @request.auth.id",
    });
    app.save(shares);
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId("shares"));
  }
);
