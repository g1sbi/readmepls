<script lang="ts">
  import { greetingWord, helloLine, statsLine } from "$lib/home/copy.js";
  import type { HomeStats } from "$lib/home/load.js";
  let {
    now,
    stats,
  }: {
    /** Null until the client knows its local time (the server's is wrong). */
    now: Date | null;
    /** Null until the home extras load, and if they fail: claim nothing. */
    stats: HomeStats | null;
  } = $props();

  const line = $derived(stats ? helloLine(stats.inProgress) : null);
</script>

<div class="hello">
  <p>
    {#if now}{greetingWord(now)}.{:else}&nbsp;{/if}
    {#if line}{line.lead}<span class="marker">{line.marked}</span
      >{line.tail}{/if}
  </p>
  <small
    >{#if stats}{statsLine(
        stats.newSinceYesterday,
        stats.savedTotal,
      )}{:else}&nbsp;{/if}</small
  >
</div>

<style>
  .hello p {
    margin: 0;
    max-width: 34rem;
    font-family: var(--font-ui);
    font-weight: var(--weight-medium);
    font-size: 1.625rem;
    line-height: 1.15;
    letter-spacing: -0.035em;
  }
  .hello small {
    display: block;
    margin-top: var(--space-2);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }
  @media (min-width: 40rem) {
    .hello p {
      font-size: 2rem;
    }
  }
</style>
