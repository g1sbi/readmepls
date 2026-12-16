/// <reference path="../pb_data/types.d.ts" />
// When an article was first finished. Written by pb_hooks/article_finished.pb.js,
// never by the client: reading stats, goals and recaps count on it. Progress
// can't stand in (it drops on a reread), nor can `updated` (archiving moves it).
// The lock is appended to the owner rules already in place.
// Down drops the field and restores the owner rules.
const OWNER = "user = @request.auth.id";
const LOCK = "@request.body.finished_at:isset = false";

migrate(
  (app) => {
    const articles = app.findCollectionByNameOrId("articles");
    articles.fields.add(new Field({ name: "finished_at", type: "date" }));
    articles.createRule = `(${String(articles.createRule)}) && ${LOCK}`;
    articles.updateRule = `(${String(articles.updateRule)}) && ${LOCK}`;
    app.save(articles);
  },
  (app) => {
    const articles = app.findCollectionByNameOrId("articles");
    articles.createRule = OWNER;
    articles.updateRule = OWNER;
    articles.fields.removeByName("finished_at");
    app.save(articles);
  }
);
