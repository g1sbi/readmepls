<script lang="ts">
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import type { PageData } from "./$types";
  import CollectionFolder from "$lib/components/ui/CollectionFolder.svelte";

  let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>Collections</title></svelte:head>

<PageHeader title="Collections" />

{#if data.collections.length === 0}
  <p class="text-muted-foreground">
    No collections yet. Create one with + next to Collections in the sidebar.
  </p>
{:else}
  <div class="flex flex-wrap gap-2">
    {#each data.collections as c (c.id)}
      <CollectionFolder name={c.name} slug={c.slug} count={c.count} />
    {/each}
  </div>
{/if}
