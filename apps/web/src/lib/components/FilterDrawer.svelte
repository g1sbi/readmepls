<!-- apps/web/src/lib/components/FilterDrawer.svelte -->
<script lang="ts">
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import type {
    LibraryParams,
    ReadState,
    TimeBucket,
    DatePreset,
    HasFlag,
    Attention,
  } from "@readmepls/types";
  import {
    READ_STATES,
    TIME_BUCKETS,
    DATE_PRESETS,
    HAS_FLAGS,
    ATTENTION,
  } from "@readmepls/types";
  import type { FacetOptions, SourceFacet } from "@readmepls/core";
  import { MediaQuery } from "svelte/reactivity";
  import { WIDE_QUERY } from "$lib/shell/nav.js";
  import * as Sheet from "$lib/components/ui/sheet";
  import { Badge } from "$lib/components/ui/badge";
  import { chipButton } from "$lib/components/ui/button";
  import {
    DATE_LABELS,
    TIME_LABELS,
    sentence,
  } from "$lib/library/filter-labels.js";
  import SourceFilter from "./SourceFilter.svelte";
  import CollectionsPanel from "./CollectionsPanel.svelte";

  type Patch = Partial<LibraryParams>;
  let {
    open,
    onClose,
    params,
    options,
    tags,
    collections,
    onChange,
    onToggleFavorite,
    collectionError = "",
    onCreateCollection,
    onRenameCollection,
    onDeleteCollection,
  }: {
    open: boolean;
    onClose: () => void;
    params: LibraryParams;
    options: FacetOptions;
    tags: { id: string; name: string }[];
    collections: { id: string; name: string; slug: string }[];
    onChange: (patch: Patch) => void;
    onToggleFavorite: (f: SourceFacet) => void;
    collectionError?: string;
    onCreateCollection: (name: string) => void;
    onRenameCollection: (id: string, name: string) => void;
    onDeleteCollection: (id: string) => void;
  } = $props();

  // Bottom sheet on phones (thumb reach), side panel from md up.
  const wide = new MediaQuery(WIDE_QUERY);
  const group = "m-0 mb-4 flex flex-wrap gap-1.5 border-0 p-0";
  const legend = "mb-1.5 w-full text-sm font-medium text-muted-foreground";

  type ListField =
    | "read"
    | "time"
    | "tag"
    | "collection"
    | "source"
    | "lang"
    | "author"
    | "has"
    | "attention";

  // Multi-select toggle over an array-valued group.
  function toggleList<T extends string>(field: ListField, val: T) {
    const cur = params[field] as T[];
    const next = cur.includes(val)
      ? cur.filter((v) => v !== val)
      : [...cur, val];
    onChange({ [field]: next } as Patch);
  }
  // Single-select date preset (click active value to clear).
  function pickPreset(field: "saved" | "published", val: DatePreset) {
    onChange({ [field]: params[field] === val ? null : val } as Patch);
  }
</script>

<Sheet.Root {open} onOpenChange={(next) => !next && onClose()}>
  <Sheet.Content side={wide.current ? "right" : "bottom"}>
    <Sheet.Header>
      <Sheet.Title>Filters</Sheet.Title>
    </Sheet.Header>
    <!-- The sheet clips (overflow-hidden); long filter lists scroll here. -->
    <ScrollArea fill>
      <div class="px-4 pb-4">
        <fieldset class={group}>
          <legend class={legend}>Read</legend>
          {#each READ_STATES as v (v)}
            <button
              class={chipButton}
              aria-label={`Read: ${sentence(v)}`}
              aria-pressed={params.read.includes(v as ReadState)}
              onclick={() => toggleList<ReadState>("read", v)}
            >
              <Badge
                variant="chip"
                selected={params.read.includes(v as ReadState)}
                >{sentence(v)}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Reading time</legend>
          {#each TIME_BUCKETS as v (v)}
            <button
              class={chipButton}
              aria-label={`Reading time: ${TIME_LABELS[v as TimeBucket]}`}
              aria-pressed={params.time.includes(v as TimeBucket)}
              onclick={() => toggleList<TimeBucket>("time", v)}
            >
              <Badge
                variant="chip"
                selected={params.time.includes(v as TimeBucket)}
                >{TIME_LABELS[v as TimeBucket]}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Tags</legend>
          {#each tags as t (t.id)}
            <button
              class={chipButton}
              aria-label={t.name}
              aria-pressed={params.tag.includes(t.id)}
              onclick={() => toggleList("tag", t.id)}
            >
              <Badge variant="chip" selected={params.tag.includes(t.id)}
                >{t.name}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Collections</legend>
          {#each collections as c (c.id)}
            <button
              class={chipButton}
              aria-label={c.name}
              aria-pressed={params.collection.includes(c.id)}
              onclick={() => toggleList("collection", c.id)}
            >
              <Badge variant="chip" selected={params.collection.includes(c.id)}
                >{c.name}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <CollectionsPanel
          {collections}
          error={collectionError}
          oncreate={onCreateCollection}
          onrename={onRenameCollection}
          ondelete={onDeleteCollection}
        />

        <fieldset class={group}>
          <legend class={legend}>Source</legend>
          <button
            class={chipButton}
            aria-label="Favorite sources only"
            aria-pressed={params.favsrc}
            onclick={() => onChange({ favsrc: !params.favsrc })}
          >
            <Badge variant="chip" selected={params.favsrc}>Favorites only</Badge
            >
          </button>
          <SourceFilter
            facets={options.sources}
            selected={new Set(params.source)}
            onToggle={(id) =>
              id === "__all__"
                ? onChange({ source: [] })
                : toggleList("source", id)}
            {onToggleFavorite}
          />
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Saved</legend>
          {#each DATE_PRESETS as v (v)}
            <button
              class={chipButton}
              aria-label={`Saved: ${DATE_LABELS[v as DatePreset]}`}
              aria-pressed={params.saved === v}
              onclick={() => pickPreset("saved", v as DatePreset)}
            >
              <Badge variant="chip" selected={params.saved === v}
                >{DATE_LABELS[v as DatePreset]}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Published</legend>
          {#each DATE_PRESETS as v (v)}
            <button
              class={chipButton}
              aria-label={`Published: ${DATE_LABELS[v as DatePreset]}`}
              aria-pressed={params.published === v}
              onclick={() => pickPreset("published", v as DatePreset)}
            >
              <Badge variant="chip" selected={params.published === v}
                >{DATE_LABELS[v as DatePreset]}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Language</legend>
          {#each options.languages as l (l)}
            <button
              class={chipButton}
              aria-label={`Language: ${l}`}
              aria-pressed={params.lang.includes(l)}
              onclick={() => toggleList("lang", l)}
            >
              <Badge variant="chip" selected={params.lang.includes(l)}
                >{l}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Author</legend>
          {#each options.authors as a (a)}
            <button
              class={chipButton}
              aria-label={`Author: ${a}`}
              aria-pressed={params.author.includes(a)}
              onclick={() => toggleList("author", a)}
            >
              <Badge variant="chip" selected={params.author.includes(a)}
                >{a}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Has</legend>
          {#each HAS_FLAGS as v (v)}
            <button
              class={chipButton}
              aria-label={`Has: ${sentence(v)}`}
              aria-pressed={params.has.includes(v as HasFlag)}
              onclick={() => toggleList<HasFlag>("has", v)}
            >
              <Badge variant="chip" selected={params.has.includes(v as HasFlag)}
                >{sentence(v)}</Badge
              >
            </button>
          {/each}
        </fieldset>

        <fieldset class={group}>
          <legend class={legend}>Needs attention</legend>
          {#each ATTENTION as v (v)}
            <button
              class={chipButton}
              aria-label={`Needs attention: ${sentence(v)}`}
              aria-pressed={params.attention.includes(v as Attention)}
              onclick={() => toggleList<Attention>("attention", v)}
            >
              <Badge
                variant="chip"
                selected={params.attention.includes(v as Attention)}
                >{sentence(v)}</Badge
              >
            </button>
          {/each}
        </fieldset>
      </div>
    </ScrollArea>
  </Sheet.Content>
</Sheet.Root>
