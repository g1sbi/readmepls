<script lang="ts">
  import { ArrowRight } from "@lucide/svelte";
  import { resolve } from "$app/paths";
  import { Button } from "$lib/components/ui/button/index.js";
  import SourcePill from "$lib/components/ui/SourcePill.svelte";
  import { readTimeLabel } from "$lib/reader/read-meta.js";
  import { sourceView } from "$lib/source/source-view.js";
  import { pickWhy } from "$lib/home/copy.js";
  import { browserPb } from "$lib/pb.js";
  import type { ArticleRecord } from "$lib/article/record.js";

  let { data: article, now }: { data: ArticleRecord; now: Date } = $props();

  const pb = browserPb();
  const content = $derived(article.expand?.content ?? null);
  const minutes = $derived(readTimeLabel(content?.read_time));
  const title = $derived(content?.title || article.url);
  const source = $derived(sourceView(pb, content));
</script>

<article class="feat">
  <div class="top">
    <span>Picked for today</span>
    {#if minutes}<span>{minutes}</span>{/if}
  </div>
  <div>
    <h2>
      <a href={resolve("/read/[id]", { id: article.id })}>{title}</a>
    </h2>
    <p class="why">{pickWhy(article.created, now)}</p>
    {#if source}
      <div class="by">
        <SourcePill
          name={source.name}
          host={source.host}
          iconUrl={source.iconUrl}
        />
      </div>
    {/if}
  </div>
  <Button
    href={resolve("/read/[id]", { id: article.id })}
    variant="marker"
    size="sm"
    class="h-11 self-start"
  >
    Start reading<ArrowRight aria-hidden="true" />
  </Button>
</article>

<style>
  .feat {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1.25rem;
    min-height: 15rem;
    padding: 1.25rem;
    border-radius: var(--radius-xl);
    background: var(--color-inverse);
    color: var(--color-text-inverse);
  }
  .top {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-xs);
    opacity: 0.7;
    font-variant-numeric: tabular-nums;
  }
  h2 {
    margin: 0;
    max-width: 16ch;
    font-family: var(--font-ui);
    font-weight: var(--weight-medium);
    font-size: 2rem;
    line-height: 1.02;
    letter-spacing: -0.045em;
    overflow-wrap: anywhere;
  }
  h2 a {
    color: inherit;
    text-decoration: none;
  }
  .why {
    margin: var(--space-3) 0 0;
    font-size: var(--text-sm);
    opacity: 0.75;
  }
  .by {
    margin-top: var(--space-3);
    opacity: 0.75;
  }
  /* SourcePill is muted by default; on the ink tile it inherits the tile's. */
  .by :global(.source-pill) {
    color: inherit;
  }
  @media (min-width: 40rem) {
    .feat {
      min-height: 17rem;
    }
    h2 {
      font-size: 2.5rem;
    }
  }
</style>
