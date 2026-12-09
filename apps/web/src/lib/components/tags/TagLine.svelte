<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    names,
    max,
    onTagClick,
    trailing,
    size = "default",
  }: {
    names: string[];
    max?: number;
    /** Tags become buttons that call this (the reader opens its picker). */
    onTagClick?: () => void;
    trailing?: Snippet;
    /** `meta`: sits in a card's meta line, taking its size, muted. */
    size?: "default" | "meta";
  } = $props();

  const shown = $derived(max === undefined ? names : names.slice(0, max));
  const hidden = $derived(names.length - shown.length);
</script>

{#if names.length || trailing}
  <div class="tag-line" data-slot="tag-line" data-size={size}>
    {#each shown as name (name)}
      {#if onTagClick}
        <button class="tag" onclick={onTagClick}
          ><span class="hash" aria-hidden="true">#</span>{name}</button
        >
      {:else}
        <span class="tag"
          ><span class="hash" aria-hidden="true">#</span>{name}</span
        >
      {/if}
    {/each}
    {#if hidden > 0}<span class="more">+{hidden}</span>{/if}
    {#if trailing}{@render trailing()}{/if}
  </div>
{/if}

<style>
  /* Tags speak in the meta's voice: small, plain text, no pills. */
  .tag-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-3);
    row-gap: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    color: var(--color-text);
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  /* 44px tap target without a visible pill, like the meta's Open original. */
  button.tag {
    position: relative;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    border-radius: var(--radius-sm);
  }
  button.tag:focus-visible {
    outline: var(--focus-ring-width) solid var(--color-ring);
    outline-offset: var(--focus-ring-offset);
  }
  .hash,
  .more {
    color: var(--color-text-muted);
  }
  .more {
    font-variant-numeric: tabular-nums;
  }
  /* In a card's meta line: the line's size, muted, # and +N one step quieter. */
  .tag-line[data-size="meta"] {
    font-size: inherit;
    color: var(--color-text-muted);
  }
  .tag-line[data-size="meta"] .hash,
  .tag-line[data-size="meta"] .more {
    color: var(--color-text-subtle);
  }
</style>
