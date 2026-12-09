<script lang="ts">
  import { Badge } from "$lib/components/ui/badge";
  import { Button, chipButton } from "$lib/components/ui/button";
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

  const pb = browserPb();
  function iconUrl(f: SourceFacet): string | null {
    return sourceFaviconUrl(pb, f.id, f.favicon);
  }
</script>

{#if facets.length > 0}
  <nav class="mb-5 flex flex-wrap gap-1.5" aria-label="Filter by source">
    <button
      class={chipButton}
      aria-pressed={selected.size === 0}
      onclick={() => onToggle("__all__")}
    >
      <Badge variant="chip" selected={selected.size === 0}>All</Badge>
    </button>
    {#each facets as f (f.id)}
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
    {/each}
  </nav>
{/if}
