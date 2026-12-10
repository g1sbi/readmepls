<script lang="ts">
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { page } from "$app/stores";
  import { resolve } from "$app/paths";
  import { browserPb } from "$lib/pb.js";
  import type { ArticleRecord } from "$lib/article/record.js";
  import { createCardActions } from "$lib/article/card-handlers.js";
  import { loadManualTagsByArticle } from "$lib/tags/actions.js";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import ArticleCard from "$lib/components/ArticleCard.svelte";
  import { ArrowLeft } from "@lucide/svelte";

  const pb = browserPb();
  let name = $state("");
  let articles = $state<ArticleRecord[]>([]);
  let manualTags = $state<Record<string, string[]>>({});
  let actionError = $state("");
  let slug = $derived($page.params.slug);
  const collections = $derived(
    ($page.data.collections ?? []) as { id: string; name: string }[],
  );

  // The slug can change mid-fetch, and actions refetch too; only the newest
  // request may write the list.
  let loadSeq = 0;
  async function load(s: string) {
    const seq = ++loadSeq;
    // Use pb.filter binding to prevent injection
    const col = await pb
      .collection("collections")
      .getFirstListItem(pb.filter("slug = {:slug}", { slug: s }));
    const items = await pb.collection("collection_items").getFullList({
      // Use pb.filter binding for collection id — never raw interpolation
      filter: pb.filter("collection = {:cid}", { cid: col.id }),
      sort: "order",
      expand: "article.content.source",
    });
    // Map expanded records to ArticleRecord view-model, mirroring library/+page.svelte
    // Older data can hold the same article twice (no unique index); the keyed
    // grid needs each id once, so keep the first by order.
    const all = items
      .map((i) => i.expand?.article as ArticleRecord | undefined)
      .filter((a): a is ArticleRecord => a != null);
    const list = all.filter(
      (a, i) => all.findIndex((b) => b.id === a.id) === i,
    );
    if (seq !== loadSeq) return;
    // Tags are decoration: a failed lookup must not blank the list.
    const tags = await loadManualTagsByArticle(
      pb,
      list.map((a) => a.id),
    ).catch((err) => {
      console.error(err);
      return {} as Record<string, string[]>;
    });
    if (seq !== loadSeq) return;
    name = col.name as string;
    articles = list;
    manualTags = tags;
  }

  $effect(() => {
    if (slug) load(slug).catch(console.error);
  });

  const cardActions = createCardActions(pb, {
    refresh: async () => {
      if (slug) await load(slug);
    },
    onError: (message) => (actionError = message),
  });
</script>

<svelte:head><title>{name}</title></svelte:head>
<div class="mx-auto max-w-(--width-prose)">
  <a
    class="text-muted-foreground hover:text-foreground mb-3 inline-flex min-h-11 items-center gap-1"
    href={resolve("/collections")}
    ><ArrowLeft class="icon-sm" aria-hidden="true" /> Collections</a
  >
  <PageHeader title={name} />
  {#if actionError}
    <p class="text-destructive mb-3 text-sm" role="alert">{actionError}</p>
  {/if}
  {#if articles.length === 0}
    <p class="text-muted-foreground py-8 text-center">
      No articles in this collection yet.
    </p>
  {:else}
    <CardGrid>
      {#each articles as a (a.id)}
        <ArticleCard
          article={a}
          manualTags={manualTags[a.id] ?? []}
          {collections}
          {...cardActions}
        />
      {/each}
    </CardGrid>
  {/if}
</div>
