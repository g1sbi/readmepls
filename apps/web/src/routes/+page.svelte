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
  import CyclingGreeting from "$lib/components/CyclingGreeting.svelte";
  import ArticleCard from "$lib/components/ArticleCard.svelte";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Library, FolderOpen } from "@lucide/svelte";

  const GREETINGS = [
    "What do you feel like reading?",
    "Found something worth keeping?",
    "Paste it now, read it later.",
    "Your reading pile, minus the clutter.",
  ];

  const pb = browserPb();
  let articles = $state<ArticleRecord[]>([]);
  let manualTags = $state<Record<string, string[]>>({});
  let actionError = $state("");
  let unsub: (() => void) | undefined;
  const feed = $derived(splitHomeFeed(articles));

  // Mount, realtime events and saves all call load(), and their requests can
  // land out of order; only the newest one may write the list.
  let loadSeq = 0;
  async function load() {
    const seq = ++loadSeq;
    // Archived articles leave home; they stay reachable from the library.
    const list = await pb.collection("articles").getList(1, 50, {
      sort: "-created",
      expand: "content.source",
      filter: pb.filter("status != {:archived}", { archived: "archived" }),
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

<section class="py-4 text-center">
  <h2 class="sr-only">Save any link and actually read it</h2>
  <CyclingGreeting phrases={GREETINGS} />
  <div class="mt-5"><CaptureForm variant="inline" /></div>
  <nav
    class="mt-4 flex flex-wrap justify-center gap-2"
    aria-label="Quick actions"
  >
    <Button href="/library" variant="tile">
      <Library aria-hidden="true" class="text-muted-foreground" />
      Browse library
    </Button>
    <Button href="/collections" variant="tile">
      <FolderOpen aria-hidden="true" class="text-muted-foreground" />
      Your collections
    </Button>
  </nav>
</section>

{#if actionError}
  <p class="text-destructive mb-3 text-sm" role="alert">{actionError}</p>
{/if}

{#if feed.active.length}
  <section class="mt-8">
    <h2 class="text-muted-foreground mb-4 text-lg font-medium">
      Working on it
    </h2>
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
  <section class="mt-8">
    <h2 class="text-muted-foreground mb-4 text-lg font-medium">
      Recently saved
    </h2>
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
    <Button variant="link" class="mt-4 h-11" href={resolve("/library")}
      >See all in your library →</Button
    >
  </section>
{/if}
