<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/stores";
  import { browserPb } from "$lib/pb.js";
  import { splitHomeFeed } from "$lib/article/home-feed.js";
  import { createCardActions } from "$lib/article/card-handlers.js";
  import { loadManualTagsByArticle } from "$lib/tags/actions.js";
  import type { ArticleRecord } from "$lib/article/record.js";
  import CaptureForm from "$lib/components/capture/CaptureForm.svelte";
  import { captureSaved } from "$lib/capture/saved.svelte.js";
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import HomeHello from "$lib/components/home/HomeHello.svelte";
  import SectionHead from "$lib/components/home/SectionHead.svelte";
  import { loadHomeStats, type HomeStats } from "$lib/home/load.js";
  import { loadModules, type LoadedModule } from "$lib/home/modules.js";
  import { HOME_MODULES } from "$lib/home/registry.js";
  import ArticleCard from "$lib/components/ArticleCard.svelte";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import { Button } from "$lib/components/ui/button/index.js";

  const pb = browserPb();
  let articles = $state<ArticleRecord[]>([]);
  let manualTags = $state<Record<string, string[]>>({});
  let actionError = $state("");
  // The server's clock is not the reader's: the greeting waits for mount.
  let now = $state<Date | null>(null);
  // Null until the stats load, and when they fail: the greeting claims nothing.
  let stats = $state<HomeStats | null>(null);
  let modules = $state<LoadedModule[]>([]);
  const feature = $derived(modules.filter((m) => m.slot === "feature"));
  const side = $derived(modules.filter((m) => m.slot === "side"));
  let unsub: (() => void) | undefined;
  const feed = $derived(splitHomeFeed(articles));

  // Mount, realtime events and saves all call load(), and their requests can
  // land out of order; only the newest one may write the list.
  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    // The list and the extras land on their own: slow stats or modules never
    // hold back the cards.
    await Promise.all([loadList(seq), loadExtras(seq)]);
  }
  async function loadList(seq: number) {
    // Archived articles leave home; they stay reachable from the library.
    // requestKey: null, because the modules query "articles" at the same time
    // and the SDK would auto-cancel one of them.
    const list = await pb.collection("articles").getList(1, 50, {
      sort: "-created",
      expand: "content.source",
      filter: pb.filter("status != {:archived}", { archived: "archived" }),
      requestKey: null,
    });
    if (seq !== loadSeq) return;
    const items = list.items as ArticleRecord[];
    // Tags are decoration: a failed lookup must not blank the list.
    const tags = await loadManualTagsByArticle(
      pb,
      items.map((a) => a.id),
    ).catch((err) => {
      console.error(err);
      return {} as Record<string, string[]>;
    });
    if (seq !== loadSeq) return;
    articles = items;
    manualTags = tags;
  }
  // Never rejects: a module that throws is left out by loadModules, and
  // failed stats leave the greeting bare.
  async function loadExtras(seq: number) {
    const [nextStats, nextModules] = await Promise.all([
      loadHomeStats(pb, new Date()).catch((err: unknown) => {
        console.error(err);
        return null;
      }),
      loadModules(HOME_MODULES, pb, new Date()),
    ]);
    if (seq !== loadSeq) return;
    stats = nextStats;
    modules = nextModules;
  }
  // Same menu actions as the library; the list is client-fetched, so a
  // mutation re-runs load() instead of invalidateAll().
  const cardActions = createCardActions(pb, {
    refresh: load,
    onError: (message) => (actionError = message),
  });
  const collections = $derived(
    ($page.data.collections ?? []) as { id: string; name: string }[],
  );

  onMount(async () => {
    now = new Date();
    // A failed first load still subscribes, so the next realtime event can
    // recover from a transient error.
    await load().catch(console.error);
    unsub = await pb
      .collection("articles")
      .subscribe("*", () => load().catch(console.error), {
        expand: "content.source",
      });
  });
  onDestroy(() => unsub?.());

  // invalidateAll() can't refresh this client-fetched list, so refetch when a
  // save completes (the realtime event alone isn't guaranteed to arrive).
  let lastSaved = captureSaved.count;
  $effect(() => {
    const n = captureSaved.count;
    if (n === lastSaved) return;
    lastSaved = n;
    load().catch(console.error);
  });
</script>

<PageHeader title="Home" />

<HomeHello {now} {stats} />

<div class="capture"><CaptureForm variant="inline" /></div>

{#if modules.length}
  <div class="feature" class:solo={!feature.length || !side.length}>
    {#each feature as m (m.id)}
      <m.component data={m.data} now={now ?? new Date()} />
    {/each}
    {#if side.length}
      <div class="col">
        <!-- #15: the "This week" goal tile slots in here, above Continue reading. -->
        {#each side as m (m.id)}
          <m.component data={m.data} now={now ?? new Date()} />
        {/each}
      </div>
    {/if}
  </div>
{/if}

{#if actionError}
  <p class="text-destructive mb-3 text-sm" role="alert">{actionError}</p>
{/if}

{#if feed.active.length}
  <section>
    <SectionHead title="Working on it" count={feed.active.length} />
    <CardGrid>
      {#each feed.active as a (a.id)}
        <ArticleCard
          article={a}
          manualTags={manualTags[a.id] ?? []}
          {collections}
          {...cardActions}
        />
      {/each}
    </CardGrid>
  </section>
{/if}

{#if feed.recent.length}
  <section>
    <SectionHead title="Recently saved">
      {#snippet action()}
        <Button variant="link" class="h-11" href={resolve("/library")}
          >See all in library</Button
        >
      {/snippet}
    </SectionHead>
    <CardGrid>
      {#each feed.recent as a (a.id)}
        <ArticleCard
          article={a}
          manualTags={manualTags[a.id] ?? []}
          {collections}
          {...cardActions}
        />
      {/each}
    </CardGrid>
  </section>
{/if}

<style>
  .capture {
    max-width: 40rem;
    margin-top: 1.25rem;
  }
  .feature {
    display: grid;
    /* minmax(0, …): a nowrap title must not widen its column past the page. */
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    margin-top: 1.25rem;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  @media (min-width: 40rem) {
    .feature {
      grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
      margin-top: var(--space-5);
    }
    .feature.solo {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
