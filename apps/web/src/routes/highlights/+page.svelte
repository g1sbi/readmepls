<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { ArrowLeft, StickyNote } from "@lucide/svelte";
  import { browserPb } from "$lib/pb.js";
  import {
    loadHighlightPage,
    type HighlightEntry,
  } from "$lib/highlight/list.js";
  import { dateLabel } from "$lib/reader/read-meta.js";
  import HighlightBand from "$lib/components/HighlightBand.svelte";
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Card } from "$lib/components/ui/card/index.js";
  import { Spinner } from "$lib/components/ui/spinner/index.js";

  const pb = browserPb();
  let entries = $state<HighlightEntry[]>([]);
  let total = $state(0);
  let more = $state(false);
  let loaded = $state(0); // pages on screen
  let view = $state<"loading" | "ready" | "error">("loading");

  async function loadNext() {
    view = "loading";
    try {
      const next = await loadHighlightPage(pb, loaded + 1);
      // A highlight made since the last page shifts the rest down by one, so
      // a page can start with something already here.
      const seen = new Set(entries.map((e) => e.highlight.id));
      entries = [
        ...entries,
        ...next.entries.filter((e) => !seen.has(e.highlight.id)),
      ];
      total = next.total;
      more = next.more;
      loaded += 1;
      view = "ready";
    } catch (err) {
      console.error(err);
      view = "error";
    }
  }
  onMount(loadNext);
</script>

<svelte:head><title>Highlights</title></svelte:head>

<div class="mx-auto flex w-full max-w-xl flex-col gap-4">
  <a
    href={resolve("/profile")}
    class="text-muted-foreground inline-flex min-h-11 items-center gap-1 self-start"
  >
    <ArrowLeft class="icon-sm" aria-hidden="true" /> Profile
  </a>
  <PageHeader title="Highlights" />

  {#if entries.length}
    <p class="text-muted-foreground m-0 text-sm">
      {total}
      {total === 1 ? "highlight" : "highlights"}
    </p>
    <ul class="m-0 flex list-none flex-col gap-3 p-0">
      {#each entries as { highlight, title, site } (highlight.id)}
        <li>
          <a
            href={resolve(
              `/read/${highlight.article}?highlight=${highlight.id}`,
            )}
            class="block rounded-lg no-underline"
          >
            <Card interactive>
              <p class="m-0 line-clamp-6 text-base leading-normal">
                <HighlightBand text={highlight.text} color={highlight.color} />
              </p>
              {#if highlight.note}
                <p class="text-muted-foreground m-0 flex gap-2">
                  <StickyNote
                    class="icon-sm mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span class="min-w-0 break-words">{highlight.note}</span>
                </p>
              {/if}
              <p class="text-muted-foreground m-0 flex gap-3 text-xs">
                <span class="min-w-0 truncate">{title}</span>
                <span class="shrink-0">{site}</span>
                <span class="shrink-0">{dateLabel(highlight.created)}</span>
              </p>
            </Card>
          </a>
        </li>
      {/each}
    </ul>
  {:else if view === "ready"}
    <p class="text-muted-foreground m-0 py-8 text-center">
      No highlights yet. Select any text in an article to make one.
    </p>
  {/if}

  {#if view === "loading"}
    <Spinner class="mx-auto my-4 size-6" />
  {:else if view === "error"}
    <div class="flex flex-col items-center gap-3 py-4">
      <p role="alert" class="text-muted-foreground m-0">
        Couldn't load your highlights.
      </p>
      <Button variant="outline" onclick={loadNext}>Try again</Button>
    </div>
  {:else if more}
    <Button variant="outline" class="self-center" onclick={loadNext}
      >Show more</Button
    >
  {/if}
</div>
