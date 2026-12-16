<script lang="ts">
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { invalidateAll } from "$app/navigation";
  import { FolderPlus } from "@lucide/svelte";
  import { browserPb } from "$lib/pb.js";
  import { createCollection } from "$lib/collections/actions.js";
  import { createErrorCopy } from "$lib/collections/copy.js";
  import CollectionNameDialog from "$lib/components/CollectionNameDialog.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import type { PageData } from "./$types";
  import CollectionFolder from "$lib/components/ui/CollectionFolder.svelte";

  let { data }: { data: PageData } = $props();
  let creating = $state(false);

  async function create(name: string) {
    const res = await createCollection(browserPb(), name);
    if (!res.ok) return createErrorCopy[res.error];
    await invalidateAll();
    return null;
  }
</script>

<svelte:head><title>Collections</title></svelte:head>

<PageHeader title="Collections">
  {#snippet actions()}
    <Button
      variant="outline"
      size="icon"
      aria-label="New collection"
      onclick={() => (creating = true)}
      ><FolderPlus aria-hidden="true" /></Button
    >
  {/snippet}
</PageHeader>

{#if data.collections.length === 0}
  <p class="text-muted-foreground">
    No collections yet. Group articles on a theme to find them fast.
  </p>
{:else}
  <div class="flex flex-wrap gap-2">
    {#each data.collections as c (c.id)}
      <CollectionFolder name={c.name} slug={c.slug} count={c.count} />
    {/each}
  </div>
{/if}

<CollectionNameDialog
  open={creating}
  title="New collection"
  submitLabel="Create"
  onSubmit={create}
  onClose={() => (creating = false)}
/>
