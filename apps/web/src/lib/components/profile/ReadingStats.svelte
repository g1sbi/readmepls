<!-- The reader's numbers, from /api/stats. Loaded after mount, because weeks
     follow the reader's time zone and only the browser knows it. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import {
    ReadingStats,
    type RankedItem,
    type WeekStats,
  } from "@readmepls/types";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Card } from "$lib/components/ui/card/index.js";
  import { Spinner } from "$lib/components/ui/spinner/index.js";

  let stats = $state<ReadingStats | null>(null);
  let failed = $state(false);

  async function load() {
    failed = false;
    try {
      const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
      const res = await fetch(
        `/api/stats?tz=${encodeURIComponent(timeZone ?? "UTC")}`,
      );
      if (!res.ok) throw new Error(`stats: ${res.status}`);
      stats = ReadingStats.parse(await res.json());
    } catch (err) {
      console.error(err);
      failed = true;
    }
  }
  onMount(load);

  const number = new Intl.NumberFormat("en");
</script>

{#snippet tile(label: string, value: number, week?: keyof WeekStats)}
  <Card class="gap-1">
    <p class="text-muted-foreground m-0">{label}</p>
    <p class="m-0 text-2xl font-medium tracking-tight">
      {number.format(value)}
    </p>
    {#if week && stats}
      <p class="text-muted-foreground m-0 text-xs">
        <span class="whitespace-nowrap"
          >{number.format(stats.thisWeek[week])} this week,</span
        >
        <span class="whitespace-nowrap"
          >{number.format(stats.lastWeek[week])} last week</span
        >
      </p>
    {/if}
  </Card>
{/snippet}

{#snippet ranking(title: string, param: "source" | "tag", items: RankedItem[])}
  {#if items.length}
    <div class="min-w-0">
      <h3 class="text-muted-foreground m-0 text-sm font-medium">{title}</h3>
      <ul class="m-0 list-none p-0">
        {#each items as item (item.id)}
          <li>
            <a
              href={resolve(`/library?${param}=${item.id}`)}
              class="flex min-h-11 items-center gap-3 no-underline hover:underline"
            >
              <span class="min-w-0 flex-1 truncate">{item.name}</span>
              <span class="text-muted-foreground text-sm tabular-nums"
                >{number.format(item.count)}</span
              >
            </a>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
{/snippet}

<section class="flex flex-col gap-4" aria-labelledby="profile-reading">
  <h2 id="profile-reading" class="text-lg font-semibold">Your reading</h2>
  {#if failed}
    <div class="flex flex-col items-start gap-3">
      <p role="alert" class="text-muted-foreground m-0">
        Couldn't load your reading stats.
      </p>
      <Button variant="outline" onclick={load}>Try again</Button>
    </div>
  {:else if !stats}
    <Spinner class="my-4 size-6" />
  {:else if stats.saved === 0}
    <p class="text-muted-foreground m-0">
      Save something to see your reading here.
    </p>
  {:else}
    <div class="grid grid-cols-2 gap-3">
      {@render tile("Finished", stats.finished, "finished")}
      {@render tile("Minutes read", stats.minutes, "minutes")}
      {@render tile("Saved", stats.saved, "saved")}
      {@render tile("Started", stats.started)}
    </div>
    <p class="m-0">You finished {stats.finishedPercent}% of what you saved.</p>
    {#if stats.longestRead}
      <div class="min-w-0">
        <h3 class="text-muted-foreground m-0 text-sm font-medium">
          Longest read
        </h3>
        <a
          href={resolve("/read/[id]", { id: stats.longestRead.articleId })}
          class="flex min-h-11 items-center gap-3 no-underline hover:underline"
        >
          <span class="min-w-0 flex-1 truncate">{stats.longestRead.title}</span>
          <span class="text-muted-foreground shrink-0 text-sm tabular-nums"
            >{number.format(stats.longestRead.minutes)} min</span
          >
        </a>
      </div>
    {/if}
    <div class="grid gap-4 sm:grid-cols-2 sm:gap-6">
      {@render ranking("Top sites", "source", stats.topSites)}
      {@render ranking("Top tags", "tag", stats.topTags)}
    </div>
  {/if}
</section>
