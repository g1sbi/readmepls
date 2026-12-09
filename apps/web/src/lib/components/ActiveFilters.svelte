<!-- apps/web/src/lib/components/ActiveFilters.svelte -->
<script lang="ts">
  import type { LibraryParams, TimeBucket } from "@readmepls/types";
  import { Badge } from "$lib/components/ui/badge";
  import { Button, chipButton } from "$lib/components/ui/button";
  import { X } from "@lucide/svelte";
  import {
    DATE_LABELS,
    TIME_LABELS,
    sentence,
  } from "$lib/library/filter-labels.js";

  type LabelLookup = {
    tag: Record<string, string>;
    collection: Record<string, string>;
    source: Record<string, string>;
  };
  type Patch = Partial<LibraryParams>;
  let {
    params,
    labels,
    onRemove,
    onClear,
    onEditQuery,
  }: {
    params: LibraryParams;
    labels: LabelLookup;
    onRemove: (patch: Patch) => void;
    onClear: () => void;
    onEditQuery?: () => void;
  } = $props();

  interface ActiveChip {
    key: string;
    label: string;
    patch: Patch;
  }

  // Build one descriptor per active value; patch removes exactly that value.
  const chips = $derived.by<ActiveChip[]>(() => {
    const out: ActiveChip[] = [];
    const listGroup = (
      field:
        | "read"
        | "time"
        | "tag"
        | "collection"
        | "source"
        | "lang"
        | "author"
        | "has"
        | "attention",
      label: (v: string) => string,
    ) => {
      const vals = params[field] as string[];
      for (const v of vals) {
        out.push({
          key: `${field}:${v}`,
          label: label(v),
          patch: { [field]: vals.filter((x) => x !== v) } as Patch,
        });
      }
    };
    listGroup("read", sentence);
    listGroup("time", (v) => TIME_LABELS[v as TimeBucket] ?? v);
    listGroup("tag", (v) => labels.tag[v] ?? v);
    listGroup("collection", (v) => labels.collection[v] ?? v);
    listGroup("source", (v) => labels.source[v] ?? v);
    listGroup("lang", (v) => v);
    listGroup("author", (v) => v);
    listGroup("has", sentence);
    listGroup("attention", sentence);
    if (params.saved)
      out.push({
        key: "saved",
        label: `Saved: ${DATE_LABELS[params.saved]}`,
        patch: { saved: null },
      });
    if (params.published)
      out.push({
        key: "published",
        label: `Published: ${DATE_LABELS[params.published]}`,
        patch: { published: null },
      });
    if (params.favsrc)
      out.push({
        key: "favsrc",
        label: "Favorite sources",
        patch: { favsrc: false },
      });
    return out;
  });
</script>

{#if chips.length || params.q}
  <div
    class="mb-4 flex flex-wrap items-center gap-1.5"
    aria-label="Active filters"
  >
    {#if params.q}
      <span class="inline-flex items-center">
        <button
          type="button"
          class={chipButton}
          aria-label={`Edit search “${params.q}”`}
          onclick={() => onEditQuery?.()}
        >
          <Badge variant="chip" selected>{`“${params.q}”`}</Badge>
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Remove search “${params.q}”`}
          onclick={() => onRemove({ q: "" })}
        >
          <X aria-hidden="true" />
        </Button>
      </span>
    {/if}
    {#each chips as c (c.key)}
      <button
        data-testid="active-chip"
        class={chipButton}
        aria-label={`Remove ${c.label}`}
        onclick={() => onRemove(c.patch)}
      >
        <Badge variant="chip" selected
          >{c.label} <X class="size-3.5" aria-hidden="true" /></Badge
        >
      </button>
    {/each}
    <Button variant="link" size="sm" onclick={onClear}>Clear all</Button>
  </div>
{/if}
