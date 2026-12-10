<!-- Global ⌘K search command palette. Composes the generated shadcn-svelte
     dialog + command primitives (CLAUDE.md: new interactive primitives go
     through shadcn-svelte, not a direct bits-ui import). No props — it is
     entirely driven by the `searchPalette` store so any part of the app can
     open it with `searchPalette.open(seedQuery?)`. -->
<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import * as Command from "$lib/components/ui/command/index.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import type { LiveSearchResult } from "@readmepls/types";
  import { searchPalette } from "$lib/stores/search-palette.svelte.js";
  import { fetchLive } from "$lib/search/live-client.js";
  import {
    loadRecentSearches,
    pushRecentSearch,
  } from "$lib/search/recent-searches.js";
  import { browserPb } from "$lib/pb.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { FileText, Folder, Hash, History } from "@lucide/svelte";
  import { markMatches } from "$lib/search/mark-matches.js";
  import { seeAllLabel } from "$lib/search/live-limit.js";
  import { sourceView } from "$lib/source/source-view.js";
  import type { ArticleRecord } from "$lib/article/record.js";

  const EMPTY: LiveSearchResult = { articles: [], tags: [], collections: [] };
  const DEBOUNCE_KEYWORD = 120;
  const DEBOUNCE_HYBRID = 250;

  let query = $state("");
  let results = $state<LiveSearchResult>(EMPTY);
  let recent = $state<string[]>([]);
  let recentArticles = $state<ArticleRecord[]>([]);

  // One AbortController per phase, not a single shared one: the hybrid
  // phase's request must never abort a still-in-flight keyword request (or
  // vice versa) — only a newer request within the *same* phase should
  // cancel an older one. Recreated per query-change cycle and aborted on
  // the debounce effect's cleanup, same as the timers below.
  let kwController: AbortController | undefined;
  let hyController: AbortController | undefined;

  const pb = browserPb();

  // Seed from the store each time the palette opens; tear down in-flight work
  // (timers via the debounce effect's own cleanup, network via abort) on close.
  $effect(() => {
    if (searchPalette.isOpen) {
      query = searchPalette.initialQuery;
      recent = loadRecentSearches();
      loadRecentlyRead();
    } else {
      reset();
    }
  });

  // Two-phase debounced search, keyed off `query` alone so it re-runs for
  // typing, clicking a recent search, and the initial store-seeded value
  // alike. Svelte's effect cleanup cancels the previous cycle's timers
  // automatically whenever `query` changes again (or the component closes).
  $effect(() => {
    const q = query;
    if (!q.trim()) {
      results = EMPTY;
      return;
    }
    const kwTimer = setTimeout(() => runSearch(q, "keyword"), DEBOUNCE_KEYWORD);
    const hyTimer = setTimeout(() => runSearch(q, "hybrid"), DEBOUNCE_HYBRID);
    return () => {
      clearTimeout(kwTimer);
      clearTimeout(hyTimer);
      kwController?.abort();
      hyController?.abort();
    };
  });

  async function loadRecentlyRead() {
    try {
      const list = await pb.collection("articles").getList(1, 5, {
        sort: "-updated",
        expand: "content.source",
        requestKey: null,
      });
      recentArticles = list.items as unknown as ArticleRecord[];
    } catch {
      recentArticles = [];
    }
  }

  function reset() {
    query = "";
    results = EMPTY;
    kwController?.abort();
    hyController?.abort();
  }

  // Phase-1 keyword shows fast; phase-2 hybrid replaces in place. Each phase
  // aborts only its own previous in-flight request (a newer keystroke's
  // keyword call cancels a stale keyword call, never a hybrid call and vice
  // versa) so the hybrid phase can't cancel a still-in-flight keyword
  // request from the same keystroke.
  async function runSearch(q: string, mode: "keyword" | "hybrid") {
    const abortController = new AbortController();
    if (mode === "keyword") {
      kwController?.abort();
      kwController = abortController;
    } else {
      hyController?.abort();
      hyController = abortController;
    }
    try {
      const r = await fetchLive(q, mode, abortController.signal);
      if (q === query) results = r;
    } catch {
      /* aborted or failed — keep the last good results */
    }
  }

  const totalArticles = $derived(results.articles.length);

  function pickArticle(id: string) {
    pushRecentSearch(query);
    close();
    goto(resolve("/read/[id]", { id }));
  }
  function pickTag(id: string) {
    close();
    goto(resolve(`/library?tag=${id}`));
  }
  function pickCollection(id: string) {
    close();
    goto(resolve(`/library?collection=${id}`));
  }
  function seeAll() {
    const q = query.trim();
    pushRecentSearch(q);
    close();
    goto(resolve(`/library?q=${encodeURIComponent(q)}`));
  }
  function reRun(q: string) {
    query = q;
  }
  function close() {
    searchPalette.close();
  }
  // An article row: the icon, then one column that wraps title, source and
  // snippet, so a long title never pushes the icon onto a line of its own.
  const itemBody = "flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2";
</script>

<Dialog.Root
  open={searchPalette.isOpen}
  onOpenChange={(v) => {
    if (!v) close();
  }}
>
  <Dialog.Content showCloseButton={false} variant="palette">
    <Dialog.Header class="sr-only">
      <Dialog.Title>Search</Dialog.Title>
      <Dialog.Description>Search your library</Dialog.Description>
    </Dialog.Header>
    <Command.Root shouldFilter={false} variant="palette">
      <Command.Input
        variant="palette"
        placeholder="Search your library…"
        bind:value={query}
        autofocus
      >
        {#snippet trailing()}
          <!-- Phones get the palette full screen, with no other way out. -->
          <Button variant="ghost" size="sm" class="sm:hidden" onclick={close}
            >Cancel</Button
          >
        {/snippet}
      </Command.Input>
      <Command.List variant="palette">
        {#if !query.trim()}
          {#if recent.length}
            <Command.Group heading="Recent searches">
              {#each recent as r (r)}
                <Command.Item
                  variant="palette"
                  indicator={false}
                  onSelect={() => reRun(r)}
                  ><History aria-hidden="true" />{r}</Command.Item
                >
              {/each}
            </Command.Group>
          {/if}
          {#if recentArticles.length}
            <Command.Group heading="Recently read">
              {#each recentArticles as a (a.id)}
                {@const source = sourceView(pb, a.expand?.content)}
                <Command.Item
                  variant="palette"
                  indicator={false}
                  onSelect={() => pickArticle(a.id)}
                >
                  <FileText aria-hidden="true" />
                  <span class={itemBody}>
                    <span class="sp-title font-medium"
                      >{a.expand?.content?.title ?? a.url}</span
                    >
                    {#if source}<span
                        class="sp-source text-xs text-muted-foreground"
                        >{source.name ?? source.host}</span
                      >{/if}
                  </span>
                </Command.Item>
              {/each}
            </Command.Group>
          {/if}
        {:else}
          {#if results.articles.length}
            <Command.Group heading="Articles">
              {#each results.articles as a (a.id)}
                <Command.Item
                  variant="palette"
                  indicator={false}
                  onSelect={() => pickArticle(a.id)}
                >
                  <FileText aria-hidden="true" />
                  <span class={itemBody}>
                    <span class="sp-title font-medium">{a.title}</span>
                    {#if a.sourceName}<span
                        class="sp-source text-xs text-muted-foreground"
                        >{a.sourceName}</span
                      >{/if}
                    {#if a.snippet}<span
                        class="sp-snippet basis-full truncate text-sm text-muted-foreground"
                        >{#each markMatches(a.snippet, query) as seg, i (i)}{#if seg.hit}<mark
                              class="bg-marker text-on-marker rounded-xs"
                              >{seg.text}</mark
                            >{:else}{seg.text}{/if}{/each}</span
                      >{/if}
                  </span>
                </Command.Item>
              {/each}
            </Command.Group>
          {/if}
          {#if results.tags.length}
            <Command.Group heading="Tags">
              {#each results.tags as t (t.id)}
                <Command.Item
                  variant="palette"
                  indicator={false}
                  onSelect={() => pickTag(t.id)}
                >
                  <Hash aria-hidden="true" /><span class="sp-title font-medium"
                    >{t.name}</span
                  >
                </Command.Item>
              {/each}
            </Command.Group>
          {/if}
          {#if results.collections.length}
            <Command.Group heading="Collections">
              {#each results.collections as c (c.id)}
                <Command.Item
                  variant="palette"
                  indicator={false}
                  onSelect={() => pickCollection(c.id)}
                  ><Folder aria-hidden="true" />{c.name}</Command.Item
                >
              {/each}
            </Command.Group>
          {/if}
          <Command.Item
            variant="palette"
            indicator={false}
            class="font-medium"
            onSelect={seeAll}
          >
            ↵ {seeAllLabel(totalArticles)} →
          </Command.Item>
        {/if}
      </Command.List>
    </Command.Root>
  </Dialog.Content>
</Dialog.Root>
