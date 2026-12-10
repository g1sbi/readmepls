<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    title,
    count,
    action,
  }: { title: string; count?: number; action?: Snippet } = $props();
</script>

<div class="head">
  <h2>
    {title}{#if count !== undefined}<span class="count">{count}</span>{/if}
  </h2>
  {#if action}{@render action()}{/if}
</div>

<style>
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin: 2.5rem 0 var(--space-4);
  }
  h2 {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--text-lg);
    font-weight: var(--weight-medium);
    letter-spacing: -0.02em;
  }
  .count {
    margin-left: var(--space-2);
    font-size: var(--text-sm);
    font-weight: 400;
    letter-spacing: 0;
    color: var(--color-text-subtle);
    font-variant-numeric: tabular-nums;
  }
</style>
