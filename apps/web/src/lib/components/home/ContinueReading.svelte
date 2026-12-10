<script lang="ts">
  import { resolve } from "$app/paths";
  import { Button } from "$lib/components/ui/button/index.js";
  import SourcePill from "$lib/components/ui/SourcePill.svelte";
  import { sourceView } from "$lib/source/source-view.js";
  import { browserPb } from "$lib/pb.js";
  import type { ContinueData } from "$lib/home/load.js";

  // `now` is part of the module contract; this module doesn't need it.
  let { data }: { data: ContinueData; now: Date } = $props();

  const pb = browserPb();
</script>

<section class="tile">
  <div class="head">
    <span>Continue reading</span><span class="n">{data.total}</span>
  </div>
  {#each data.articles as a (a.id)}
    {@const source = sourceView(pb, a.expand?.content)}
    <div class="row">
      {#if source}
        <SourcePill name={null} host={source.host} iconUrl={source.iconUrl} />
      {/if}
      <a class="title row-link" href={resolve("/read/[id]", { id: a.id })}
        >{a.expand?.content?.title || a.url}</a
      >
      <span class="bar" aria-hidden="true"
        ><span style="width: {Math.round(a.progress * 100)}%"></span></span
      >
      <span class="pc">{Math.round(a.progress * 100)}%</span>
    </div>
  {/each}
  <Button
    href={resolve("/library")}
    variant="link"
    size="sm"
    class="more h-11 self-start"
  >
    Open library
  </Button>
</section>

<style>
  .tile {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: var(--space-4) 1.125rem;
    border-radius: var(--radius-xl);
    background: var(--color-surface);
    box-shadow: 0 0 0 1px var(--color-hairline);
  }
  .head {
    display: flex;
    justify-content: space-between;
    margin-bottom: 0.375rem;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }
  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-height: 3rem;
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
  }
  .row + .row {
    border-top: 1px solid var(--color-hairline);
  }
  /* The row's source is just the mark; its name would crowd the title. */
  .row :global(.source-pill .label) {
    display: none;
  }
  /* The whole 3rem row is the tap target: the title's ::after covers it. */
  .row-link::after {
    content: "";
    position: absolute;
    inset: 0;
  }
  .row-link:focus-visible {
    outline: none;
  }
  .row:has(.row-link:focus-visible) {
    outline: 2px solid var(--color-ring);
    outline-offset: 2px;
    border-radius: var(--radius-sm);
  }
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: inherit;
    text-decoration: none;
  }
  .bar {
    flex: none;
    width: 3.5rem;
    height: 4px;
    border-radius: 2px;
    background: var(--color-surface-sunken);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--color-text);
  }
  .pc {
    width: 2rem;
    text-align: right;
    font-size: var(--text-xs);
    font-weight: 400;
    color: var(--color-text-subtle);
    font-variant-numeric: tabular-nums;
  }
  .tile :global(.more) {
    margin-top: auto;
  }
</style>
