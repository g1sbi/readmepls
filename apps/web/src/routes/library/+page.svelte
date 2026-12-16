<!-- apps/web/src/routes/library/+page.svelte -->
<script lang="ts">
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { onMount, onDestroy } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import type { PageData } from "./$types";
  import type { LibraryParams, Sort } from "@readmepls/types";
  import { serializeLibraryParams, type SourceFacet } from "@readmepls/core";
  import { activeFilterCount } from "$lib/library/active-count.js";
  import { applyPatch } from "$lib/library/url-state.js";
  import { searchPalette } from "$lib/stores/search-palette.svelte.js";
  import { browserPb } from "$lib/pb.js";
  import {
    createCollection as createCollectionAction,
    deleteCollection as deleteCollectionAction,
    renameCollection as renameCollectionAction,
  } from "$lib/collections/actions.js";
  import { renameErrorCopy } from "$lib/collections/copy.js";
  import { createCardActions } from "$lib/article/card-handlers.js";
  import type { ArticleRecord } from "$lib/article/record.js";
  import ArticleCard from "$lib/components/ArticleCard.svelte";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import LibraryToolbar from "$lib/components/LibraryToolbar.svelte";
  import ActiveFilters from "$lib/components/ActiveFilters.svelte";
  import FilterDrawer from "$lib/components/FilterDrawer.svelte";
  import CaptureSheet from "$lib/components/shell/CaptureSheet.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { reveal } from "$lib/actions/reveal.js";

  let { data }: { data: PageData } = $props();
  let filtersOpen = $state(false);
  let captureOpen = $state(false);
  let articleError = $state("");

  // Collection CRUD error: separate from article errors; surfaced inside
  // FilterDrawer's CollectionsPanel, cleared on each create attempt.
  let collectionError = $state("");

  const pb = browserPb();

  // Per-article actions: mutate then invalidate so the server load re-runs and
  // the grid reflects the change (same refresh path as realtime).
  const cardActions = createCardActions(pb, {
    refresh: invalidateAll,
    onError: (message) => (articleError = message),
  });
  async function toggleFavorite(facet: SourceFacet) {
    const uid = pb.authStore.model?.id;
    if (!uid) return;
    if (facet.favorite) {
      const row = await pb
        .collection("source_favorites")
        .getFirstListItem(pb.filter("source = {:s}", { s: facet.id }));
      await pb.collection("source_favorites").delete(row.id);
    } else {
      await pb
        .collection("source_favorites")
        .create({ user: uid, source: facet.id });
    }
    await invalidateAll();
  }

  // Collection CRUD (FilterDrawer's CollectionsPanel) is a different feature
  // from collection *filtering*. Mutates then invalidates so
  // `data.facets.collections` refreshes via the server load.
  const libraryErrorCopy = {
    duplicate: "A collection with that name already exists.",
    empty: "Give it a name first.",
    failed: "Couldn't create it. Try again.",
    unauthenticated: "Sign in again to create collections.",
  } as const;
  async function createCollection(name: string) {
    collectionError = "";
    const res = await createCollectionAction(pb, name);
    if (res.ok) await invalidateAll();
    else collectionError = libraryErrorCopy[res.error];
  }
  async function renameCollection(id: string, name: string) {
    collectionError = "";
    const res = await renameCollectionAction(pb, id, name);
    if (res.ok) await invalidateAll();
    else collectionError = renameErrorCopy[res.error];
  }
  async function deleteCollection(id: string) {
    collectionError = "";
    try {
      await deleteCollectionAction(pb, id);
    } catch (err) {
      console.error(err);
      collectionError = "Couldn't delete it. Try again.";
      return;
    }
    await invalidateAll();
  }

  const labels = $derived({
    tag: Object.fromEntries(data.facets.tags.map((t) => [t.id, t.name])),
    collection: Object.fromEntries(
      data.facets.collections.map((c) => [c.id, c.name]),
    ),
    source: Object.fromEntries(
      data.facets.options.sources.map((s) => [s.id, s.name ?? s.host]),
    ),
  });

  const pageCount = $derived(
    Math.max(1, Math.ceil(data.page.totalItems / data.page.perPage)),
  );
  // Distinguishes "nothing saved" from "filters hide everything".
  const filtered = $derived(
    data.params.q !== "" || activeFilterCount(data.params) > 0,
  );

  function navigate(next: LibraryParams) {
    const qs = serializeLibraryParams(next).toString();
    goto(qs ? resolve(`/library?${qs}`) : resolve("/library"), {
      keepFocus: true,
      noScroll: true,
    });
  }
  const patch = (p: Partial<LibraryParams>) =>
    navigate(applyPatch(data.params, p));
  const clearAll = () =>
    navigate({
      ...data.params,
      read: [],
      time: [],
      tag: [],
      collection: [],
      source: [],
      favsrc: false,
      saved: null,
      published: null,
      lang: [],
      author: [],
      has: [],
      attention: [],
      q: "",
      page: 1,
    });

  // New captures should surface without a manual reload.
  let unsub: (() => void) | undefined;
  onMount(async () => {
    unsub = await pb
      .collection("articles")
      .subscribe("*", () => invalidateAll());
  });
  onDestroy(() => unsub?.());
</script>

<PageHeader title="Library" />

{#if articleError}
  <p class="text-destructive mb-3 text-sm" role="alert">{articleError}</p>
{/if}

<LibraryToolbar
  params={data.params}
  total={data.page.totalItems}
  onSort={(s: Sort) => patch({ sort: s })}
  onOpenFilters={() => (filtersOpen = true)}
/>
<ActiveFilters
  params={data.params}
  {labels}
  onRemove={patch}
  onClear={clearAll}
  onEditQuery={() => searchPalette.open(data.params.q)}
/>
<FilterDrawer
  open={filtersOpen}
  onClose={() => (filtersOpen = false)}
  params={data.params}
  options={data.facets.options}
  tags={data.facets.tags}
  collections={data.facets.collections}
  onChange={patch}
  onToggleFavorite={toggleFavorite}
  {collectionError}
  onCreateCollection={createCollection}
  onRenameCollection={renameCollection}
  onDeleteCollection={deleteCollection}
/>

{#if data.page.items.length === 0}
  {#if filtered}
    <div
      class="rounded-lg px-5 py-10 text-center ring-1 ring-hairline ring-inset"
    >
      <h2 class="mb-1.5 text-xl font-medium">Nothing matches those filters</h2>
      <p class="text-muted-foreground mx-auto mb-4 max-w-[40ch]">
        Try fewer filters, or clear them to see everything.
      </p>
      <Button variant="outline" onclick={clearAll}>Clear filters</Button>
    </div>
  {:else}
    <div
      class="rounded-lg px-5 py-10 text-center ring-1 ring-hairline ring-inset"
    >
      <h2 class="mb-1.5 text-xl font-medium">Nothing saved yet</h2>
      <p class="text-muted-foreground mx-auto mb-4 max-w-[40ch]">
        Save a link and it lands here, ready to read without the clutter.
      </p>
      <Button onclick={() => (captureOpen = true)}>Save a link</Button>
    </div>
  {/if}
{:else}
  <CardGrid>
    {#each data.page.items as a, i (a.id)}
      {@const article = a as ArticleRecord}
      <div use:reveal={{ delay: Math.min(i, 8) * 40 }}>
        <ArticleCard
          {article}
          manualTags={data.manualTags[article.id] ?? []}
          collections={data.facets.collections}
          {...cardActions}
        />
      </div>
    {/each}
  </CardGrid>

  {#if data.page.totalItems > data.page.perPage}
    <nav
      class="my-6 flex items-center justify-center gap-4 text-sm"
      aria-label="Library pagination"
    >
      <Button
        variant="outline"
        size="sm"
        disabled={data.page.page <= 1}
        onclick={() => patch({ page: data.page.page - 1 })}>Previous</Button
      >
      <span class="text-muted-foreground tabular-nums"
        >Page {data.page.page} of {pageCount}</span
      >
      <Button
        variant="outline"
        size="sm"
        disabled={data.page.page >= pageCount}
        onclick={() => patch({ page: data.page.page + 1 })}>Next</Button
      >
    </nav>
  {/if}
{/if}

<CaptureSheet open={captureOpen} onClose={() => (captureOpen = false)} />
