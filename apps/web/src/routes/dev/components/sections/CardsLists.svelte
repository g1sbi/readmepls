<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import * as Collapsible from "$lib/components/ui/collapsible";
  import { Button } from "$lib/components/ui/button";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import SourcePill from "$lib/components/ui/SourcePill.svelte";
  import CollectionFolder from "$lib/components/ui/CollectionFolder.svelte";
  import ArticleCard from "$lib/components/ArticleCard.svelte";

  // One card per state in the gate-5a decisions (library mockup).
  const ok = (extra: Record<string, unknown> = {}) => ({
    extract_status: "ok",
    title: "How Snell's law was found",
    excerpt:
      "Light bends as it crosses from one medium into another, and the angle depends on how fast it travels in each.",
    read_time: 12,
    canonical_url: "https://en.wikipedia.org/wiki/Snell%27s_law",
    ai_tags_json: ["optics", "history of science"],
    ...extra,
  });
  const created = "2026-11-02 10:00:00.000Z";
  const articles = [
    {
      label: "Ready",
      article: {
        id: "ok",
        url: "https://example.com/a",
        created,
        expand: { content: ok() },
      },
    },
    {
      label: "In progress",
      article: {
        id: "reading",
        url: "https://example.com/b",
        created,
        progress: 0.42,
        expand: { content: ok() },
      },
    },
    {
      label: "Finished, five tags",
      article: {
        id: "done",
        url: "https://example.com/c",
        created,
        progress: 0.99,
        expand: {
          content: ok({
            ai_tags_json: [
              "optics",
              "refraction",
              "physics",
              "lenses",
              "history",
            ],
          }),
        },
      },
    },
    {
      label: "Processing",
      article: {
        id: "proc",
        url: "https://nautil.us/why-we-forget-what-we-read",
      },
    },
    {
      label: "Failed",
      article: {
        id: "fail",
        url: "https://medium.com/x",
        created,
        expand: {
          content: {
            extract_status: "failed",
            title: "The problem with productivity advice",
            canonical_url: "https://medium.com/x",
            failure_reason:
              "Couldn't save this page. The site blocked the request.",
          },
        },
      },
    },
    {
      label: "Partial",
      article: {
        id: "partial",
        url: "https://example.com/d",
        created,
        expand: { content: ok({ extract_status: "partial", read_time: 4 }) },
      },
    },
    {
      label: "No excerpt, source, tags or title",
      article: {
        id: "bare",
        url: "https://example.org/notes/2026/12/a-very-long-path-segment-that-keeps-going-without-any-spaces",
        created,
        expand: { content: { extract_status: "ok" } },
      },
    },
    {
      label: "Long title and host",
      article: {
        id: "long",
        url: "https://example.com/e",
        created,
        expand: {
          content: ok({
            title:
              "On the measurement of the refractive index of transparent media by the method of minimum deviation, with notes on the history of the experiment and its many failed replications",
            canonical_url:
              "https://research-papers.department-of-physics.university-of-somewhere.edu/x",
            ai_tags_json: [],
            read_time: 45,
          }),
        },
      },
    },
    {
      label: "Archived",
      article: {
        id: "arch",
        url: "https://example.com/f",
        created,
        status: "archived",
        expand: {
          content: ok({ excerpt: "", ai_tags_json: [], read_time: 6 }),
        },
      },
    },
  ];
  const noop = () => {};
  let open = $state(true);
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Card</h4>
    <Card.Root>
      <Card.Header>
        <Card.Title>Static card</Card.Title>
        <Card.Description>Hairline ring, 16px radius.</Card.Description>
      </Card.Header>
    </Card.Root>
    <Card.Root interactive>
      <Card.Header>
        <Card.Title>Interactive card</Card.Title>
        <Card.Description>Lifts on hover with a fine pointer.</Card.Description>
      </Card.Header>
    </Card.Root>
  </div>

  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Article card</h4>
    {#each articles as { label, article } (article.id)}
      <p class="text-muted-foreground text-xs">{label}</p>
      <ArticleCard
        {article}
        manualTags={article.id === "ok" ? ["Optics"] : []}
        collections={[{ id: "c1", name: "Read later" }]}
        onRetry={noop}
        onDelete={noop}
        onAddToCollection={noop}
        onArchive={noop}
        onUnarchive={noop}
      />
    {/each}
  </div>

  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Card grid</h4>
    <CardGrid>
      {#each [1, 2, 3] as n (n)}
        <Card.Root><Card.Title>Item {n}</Card.Title></Card.Root>
      {/each}
    </CardGrid>
  </div>

  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Source pill</h4>
    <SourcePill name="Example Journal" host="example.com" />
    <SourcePill host="a-rather-long-hostname.example.org" />
  </div>

  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Collection folder</h4>
    <CollectionFolder name="Read later" slug="read-later" count={12} />
  </div>

  <div class="flex flex-col gap-3">
    <h4 class="text-muted-foreground text-xs font-medium">Collapsible</h4>
    <Collapsible.Root bind:open>
      <Collapsible.Trigger>
        {#snippet child({ props })}
          <Button variant="outline" {...props}>
            {open ? "Hide details" : "Show details"}
          </Button>
        {/snippet}
      </Collapsible.Trigger>
      <Collapsible.Content>
        <p class="text-muted-foreground pt-2 text-sm">Hidden details.</p>
      </Collapsible.Content>
    </Collapsible.Root>
  </div>
</div>
