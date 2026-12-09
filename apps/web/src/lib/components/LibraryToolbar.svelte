<script lang="ts">
  import type { LibraryParams, Sort } from "@readmepls/types";
  import { SlidersHorizontal, ChevronDown } from "@lucide/svelte";
  import { activeFilterCount } from "$lib/library/active-count.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";

  let {
    params,
    total,
    onSort,
    onOpenFilters,
  }: {
    params: LibraryParams;
    total: number;
    onSort: (s: Sort) => void;
    onOpenFilters: () => void;
  } = $props();

  const SORT_ORDER: Sort[] = [
    "-created",
    "created",
    "-published",
    "-read_time",
    "read_time",
    "-updated",
    "title",
    "relevance",
  ];
  const SORT_LABELS: Record<Sort, string> = {
    "-created": "Newest saved",
    created: "Oldest saved",
    "-published": "Recently published",
    "-read_time": "Longest",
    read_time: "Shortest",
    "-updated": "Recently read",
    title: "Title A–Z",
    relevance: "Relevance",
  };

  const sorts = $derived(
    SORT_ORDER.filter((v) => v !== "relevance" || params.q).map((value) => ({
      value,
      label: SORT_LABELS[value],
    })),
  );
  const currentLabel = $derived(SORT_LABELS[params.sort] ?? "Sort");

  const activeCount = $derived(activeFilterCount(params));
</script>

<!-- Filters + sort share a row at any width; the count takes its own line on
     phones and floats right from `sm`. -->
<div class="mb-3 flex flex-wrap items-center gap-2">
  <Button variant="outline" size="sm" onclick={onOpenFilters}>
    <SlidersHorizontal aria-hidden="true" />
    Filters
    {#if activeCount > 0}
      <span class="text-muted-foreground tabular-nums">{activeCount}</span>
    {/if}
  </Button>

  <DropdownMenu.Root>
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        <Button
          {...props}
          variant="outline"
          size="sm"
          aria-label={`Sort: ${currentLabel}`}
        >
          {currentLabel}
          <ChevronDown aria-hidden="true" />
        </Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Content align="start">
      <DropdownMenu.RadioGroup
        value={params.sort}
        onValueChange={(v) => onSort(v as Sort)}
      >
        {#each sorts as s (s.value)}
          <DropdownMenu.RadioItem
            value={s.value}
            closeOnSelect
            class="group/sort pl-6 [&_[data-slot=dropdown-menu-radio-item-indicator]]:hidden"
          >
            <span
              aria-hidden="true"
              class="absolute left-2 size-2 rounded-full group-data-[state=checked]/sort:bg-marker"
            ></span>
            {s.label}
          </DropdownMenu.RadioItem>
        {/each}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  </DropdownMenu.Root>

  <span
    class="text-muted-foreground w-full text-sm tabular-nums sm:ml-auto sm:w-auto"
    >{total} article{total === 1 ? "" : "s"}</span
  >
</div>
