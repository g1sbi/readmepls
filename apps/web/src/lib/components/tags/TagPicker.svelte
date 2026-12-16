<script lang="ts">
  import * as Command from "$lib/components/ui/command";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Check, Plus } from "@lucide/svelte";
  import { pickerRows, CREATE_VALUE } from "$lib/tags/picker-rows.js";
  import type { TagOption } from "$lib/tags/actions.js";

  let {
    onArticle,
    all,
    loading,
    error,
    variant,
    onToggle,
    onCreate,
  }: {
    onArticle: TagOption[];
    all: TagOption[];
    loading: boolean;
    error: string | null;
    variant: "popover" | "sheet";
    onToggle: (tag: TagOption, on: boolean) => void;
    onCreate: (name: string) => void;
  } = $props();

  let query = $state("");
  let input = $state<HTMLInputElement | null>(null);
  // The bar variant shows no focus ring, so land focus here deliberately.
  $effect(() => input?.focus());

  // The highlighted row. Enter acts on it, so we steer it to the exact match
  // or to "Create" whenever the query changes. Arrow keys still move it.
  const rows = $derived(pickerRows(query, onArticle, all));
  let highlighted = $derived(rows.preferred ?? "");

  // bits-ui re-selects the first row a tick or two after the query changes
  // (and Enter reads that DOM state), so a fast Enter could act on a stale
  // row. Until the user arrows, Enter goes straight to `preferred`.
  let navigated = $state(false);
  $effect.pre(() => {
    void query;
    navigated = false;
  });
  function onKeyCapture(e: KeyboardEvent) {
    if (["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
      navigated = true;
      return;
    }
    if (e.key !== "Enter" || e.isComposing || navigated) return;
    // Swallow Enter here so bits-ui's own handler can't click a re-highlighted
    // row we did not choose; act only on what the picker is showing.
    e.preventDefault();
    e.stopPropagation();
    if (loading || !rows.preferred) return;
    if (rows.preferred === CREATE_VALUE) return create();
    // An exact match that is already ticked stays ticked: Enter only ticks.
    const tag = all.find((t) => t.id === rows.preferred);
    if (tag && !onArticle.some((t) => t.id === tag.id)) select(tag, true);
  }

  function select(tag: TagOption, on: boolean) {
    onToggle(tag, on);
  }
  function create() {
    if (!rows.create) return;
    onCreate(rows.create);
    query = "";
  }
</script>

{#snippet row(tag: TagOption, on: boolean)}
  <Command.Item
    value={tag.id}
    indicator={false}
    aria-checked={on}
    onSelect={() => select(tag, !on)}
    class="min-h-9 pointer-coarse:min-h-11 gap-2.5 rounded-[10px] px-2.5"
  >
    <span class="box" data-on={on} aria-hidden="true">
      {#if on}<Check />{/if}
    </span>
    <span class="name">{tag.name}</span>
    <span class="count">{tag.count}</span>
  </Command.Item>
{/snippet}

<div role="none" onkeydowncapture={onKeyCapture}>
  <Command.Root
    shouldFilter={false}
    bind:value={highlighted}
    class="tag-picker"
    data-variant={variant}
  >
    <Command.Input
      bind:ref={input}
      variant={variant === "popover" ? "bar" : "pill"}
      bind:value={query}
      placeholder={all.length || onArticle.length
        ? "Find or create a tag"
        : "Create your first tag"}
      aria-label="Find or create a tag"
    />
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <!-- Popover: capped at 320px; the sheet scrolls as a whole instead. -->
    <Command.List
      class="tag-list"
      viewportClass={variant === "sheet" ? "max-h-none" : "max-h-80"}
    >
      {#if loading}
        <div class="loading">
          <Skeleton class="h-4 w-3/4" /><Skeleton class="h-4 w-1/2" />
        </div>
      {:else}
        {#if !query && rows.onArticle.length}
          <Command.Group heading="On this article">
            {#each rows.onArticle as t (t.id)}{@render row(t, true)}{/each}
          </Command.Group>
          {#if rows.others.length}<Command.Separator />{/if}
        {/if}
        {#if rows.others.length || rows.create}
          <Command.Group heading="Your tags">
            {#each rows.others as t (t.id)}{@render row(t, false)}{/each}
            {#if rows.create}
              <Command.Item
                value={CREATE_VALUE}
                indicator={false}
                onSelect={create}
                class="min-h-9 pointer-coarse:min-h-11 gap-2.5 rounded-[10px] px-2.5 create"
              >
                <Plus aria-hidden="true" />
                <span>Create <b>{rows.create}</b></span>
              </Command.Item>
            {/if}
          </Command.Group>
        {/if}
        {#if query && rows.onArticle.length}
          <Command.Separator />
          <Command.Group heading="On this article">
            {#each rows.onArticle as t (t.id)}{@render row(t, true)}{/each}
          </Command.Group>
        {/if}
      {/if}
    </Command.List>
  </Command.Root>
</div>

<style>
  /* Spacing (approved v3): 6px list padding + 10px row padding puts the
     search icon, the boxes and the + on one 16px inset. Rows are 36px on
     a fine pointer and 44px on touch. */
  :global(.tag-picker) {
    background: transparent;
    padding: 0 !important;
    border-radius: 0 !important;
    font-family: var(--font-ui);
  }
  :global(.tag-picker .tag-list) {
    padding: 6px;
  }
  :global(.tag-picker[data-variant="sheet"] .tag-list) {
    padding: var(--space-2) 0;
  }
  :global(.tag-picker [data-command-group-heading]) {
    padding: var(--space-2) 10px var(--space-1);
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }
  :global(.tag-picker [data-command-separator]) {
    height: 1px;
    margin: 6px 0;
    background: var(--color-hairline);
  }
  /* Pull the rule edge to edge past the popover list's 6px padding; the
     sheet list has no side padding, so there it would overflow. */
  :global(.tag-picker[data-variant="popover"] [data-command-separator]) {
    margin-inline: -6px;
  }
  :global(.tag-picker .create) {
    color: var(--color-text-muted);
  }
  :global(.tag-picker .create b) {
    font-weight: var(--weight-medium);
    color: var(--color-text);
  }
  .box {
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1.5px var(--color-border-strong);
    flex-shrink: 0;
  }
  .box[data-on="true"] {
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    box-shadow: none;
  }
  .box :global(svg) {
    width: 11px;
    height: 11px;
    stroke-width: 2.4;
  }
  .count {
    margin-left: auto;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }
  .error {
    margin: var(--space-2) 16px 0;
    font-size: var(--text-sm);
    color: color-mix(in srgb, var(--color-danger) 70%, var(--color-text));
  }
  .loading {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3) 10px;
  }
</style>
