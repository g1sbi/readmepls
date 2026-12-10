<script lang="ts">
  import type { ShareCard } from "@readmepls/core";
  import { Button } from "$lib/components/ui/button";

  // `compact` shrinks the type and hero for the share-modal preview. Highlight
  // text and notes are user content and are only ever rendered as text.
  let { card, compact = false }: { card: ShareCard; compact?: boolean } =
    $props();

  // siteName already falls back to the host in the DTO.
  const sourceLine = $derived(
    card.readTime
      ? `${card.siteName} · ${card.readTime} min read`
      : card.siteName,
  );
</script>

<article
  class="share-card"
  data-compact={compact ? "" : undefined}
  class:compact
>
  {#if card.heroImage}
    <img class="hero" src={card.heroImage} alt="" loading="lazy" />
  {/if}
  <div class="body">
    <p class="source">{sourceLine}</p>
    <svelte:element this={compact ? "h2" : "h1"} class="title"
      >{card.title}</svelte:element
    >
    {#if card.excerpt}
      <p class="excerpt" data-excerpt>{card.excerpt}</p>
    {/if}
    {#if card.highlights.length > 0}
      <h2 class="hl-head">Highlights</h2>
      {#each card.highlights as h, i (i)}
        <p class="hl"><mark>{h.text}</mark></p>
        {#if h.note}<p class="note">{h.note}</p>{/if}
      {/each}
    {/if}
    {#if card.originalUrl && compact}
      <!-- A picture of the card: clicking it must not leave the reader. -->
      <Button disabled aria-hidden="true" tabindex={-1} class="w-full" size="sm"
        >Read the original</Button
      >
    {:else if card.originalUrl}
      <Button href={card.originalUrl} rel="noopener noreferrer" class="w-full"
        >Read the original</Button
      >
    {/if}
  </div>
</article>

<style>
  .share-card {
    background: var(--color-surface);
    border: 1px solid var(--color-hairline);
    border-radius: var(--radius-lg);
    overflow: hidden;
    font-family: var(--font-ui);
    color: var(--color-text);
  }
  .hero {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 8;
    object-fit: cover;
    background: var(--color-surface-sunken);
  }
  .compact .hero {
    aspect-ratio: 16 / 5;
    /* Keeps the dialog's Copy link above the fold on a laptop screen. */
    max-height: 5.5rem;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.125rem 1.125rem 1.25rem;
  }
  .compact .body {
    gap: 0.5rem;
    padding: 0.875rem;
  }
  .source {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
  .title {
    margin: 0;
    font-size: var(--text-xl);
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .compact .title {
    font-size: var(--text-md);
  }
  .excerpt {
    margin: 0;
    color: var(--color-text-muted);
  }
  .hl-head {
    margin: 0.25rem 0 0;
    font-size: var(--text-sm);
    font-weight: 500;
    color: var(--color-text-subtle);
  }
  .hl {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .hl mark {
    background: linear-gradient(
      transparent 12%,
      var(--color-marker-soft) 12%,
      var(--color-marker-soft) 88%,
      transparent 88%
    );
    color: inherit;
    padding: 0 2px;
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }
  .note {
    margin: 0;
    padding-left: 0.75rem;
    border-left: 2px solid var(--color-hairline);
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    overflow-wrap: anywhere;
  }
</style>
