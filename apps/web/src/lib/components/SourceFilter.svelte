<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button, chipButton } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Star } from "@lucide/svelte";
  import { browserPb } from "$lib/pb.js";
  import type { SourceFacet } from "@readmepls/core";
  import { sourceFaviconUrl } from "$lib/source/source-view.js";

  let {
    facets,
    selected,
    onToggle,
    onToggleFavorite,
  }: {
    facets: SourceFacet[];
    selected: Set<string>;
    onToggle: (id: string) => void;
    onToggleFavorite: (facet: SourceFacet) => void;
  } = $props();

  // A short list is scanned by eye; past this many, a find box helps.
  const FIND_SOURCES_AFTER = 8;

  const pb = browserPb();
  let query = $state("");
  // Filtering only hides chips: selection is the caller's and stays as is.
  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return facets;
    return facets.filter(
      (f) =>
        f.host.toLowerCase().includes(q) ||
        (f.name ?? "").toLowerCase().includes(q),
    );
  });
  function iconUrl(f: SourceFacet): string | null {
    return sourceFaviconUrl(pb, f.id, f.favicon);
  }
</script>

{#if facets.length > 0}
  {#if facets.length > FIND_SOURCES_AFTER}
    <Label for="source-find" class="sr-only">Find a source</Label>
    <Input
      id="source-find"
      type="search"
      placeholder="Find a source"
      class="mb-3"
      bind:value={query}
    />
  {/if}
  <nav class="mb-5 flex flex-wrap gap-1.5" aria-label="Filter by source">
    <button
      class={chipButton}
      aria-pressed={selected.size === 0}
      onclick={() => onToggle("__all__")}
    >
      <Badge variant="chip" selected={selected.size === 0}>All</Badge>
    </button>
    {#each shown as f (f.id)}
      {@const url = iconUrl(f)}
      <span class="inline-flex items-center gap-0.5">
        <button
          class={chipButton}
          aria-pressed={selected.has(f.id)}
          onclick={() => onToggle(f.id)}
        >
          <Badge variant="chip" selected={selected.has(f.id)}>
            {#if url}<img
                class="size-3.5 rounded-sm object-contain"
                src={url}
                alt=""
                width="14"
                height="14"
              />{/if}
            {f.name || f.host}
            <span class="text-xs opacity-70">{f.count}</span>
          </Badge>
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-muted-foreground"
          aria-label={f.favorite
            ? `Unfavorite ${f.host}`
            : `Favorite ${f.host}`}
          aria-pressed={f.favorite}
          onclick={() => onToggleFavorite(f)}
        >
          <Star
            class={f.favorite ? "fill-marker text-foreground" : ""}
            aria-hidden="true"
          />
        </Button>
      </span>
    {:else}
      <p class="text-muted-foreground self-center px-2 text-sm">
        No sources match.
      </p>
    {/each}
  </nav>
{/if}
