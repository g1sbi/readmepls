<script lang="ts">
  import type { Snippet } from "svelte";

  // Shared shell for the long-form pages (/docs, /privacy): one column of
  // readable prose on Marker tokens.
  let { children }: { children: Snippet } = $props();
</script>

<main class="doc">{@render children()}</main>

<style>
  .doc {
    max-width: 720px;
    margin: 0 auto;
    padding: 2rem 1rem 2rem;
  }
  .doc :global(h1) {
    font-weight: var(--weight-bold);
    font-size: clamp(2rem, 7vw, 3rem);
    letter-spacing: -0.03em;
    line-height: 1.05;
    margin-bottom: 0.75rem;
  }
  .doc :global(.lede) {
    color: var(--color-text-muted);
    font-size: var(--text-lg);
    margin-bottom: 2.5rem;
  }
  .doc :global(.lede:has(+ .effective)) {
    margin-bottom: 0.5rem;
  }
  .doc :global(.effective) {
    color: var(--color-text-subtle);
    font-size: var(--text-sm);
    margin-bottom: 2.5rem;
  }
  .doc :global(section) {
    margin-bottom: 2.25rem;
    scroll-margin-top: 2rem;
  }
  .doc :global(h2) {
    font-weight: var(--weight-bold);
    font-size: var(--text-lg);
    letter-spacing: var(--tracking-tight);
    margin-bottom: 0.6rem;
  }
  .doc :global(p),
  .doc :global(ul) {
    color: var(--color-text-muted);
    line-height: 1.6;
  }
  .doc :global(p + p),
  .doc :global(p + .code-block),
  .doc :global(.code-block + p) {
    margin-top: 0.75rem;
  }
  .doc :global(ul) {
    padding-left: 1.25rem;
    margin: 0.5rem 0;
  }
  .doc :global(li) {
    margin-bottom: 0.4rem;
  }
  .doc :global(strong) {
    color: var(--color-text);
    font-weight: var(--weight-medium);
  }
  .doc :global(a) {
    color: var(--color-text);
    font-weight: var(--weight-medium);
    text-underline-offset: 3px;
  }
  .doc :global(:not(pre) > code) {
    font-family: var(--font-mono);
    font-size: 0.875em;
    background: var(--color-surface-sunken);
    border-radius: var(--radius-xs);
    padding: 0.1em 0.35em;
    color: var(--color-text);
    overflow-wrap: anywhere;
  }
  .doc :global(.more) {
    margin-top: 3rem;
  }
  @media (min-width: 48rem) {
    .doc {
      padding: 2.5rem 1.75rem 2rem;
    }
  }
</style>
