<script lang="ts">
  import { resolve } from "$app/paths";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";
  import { Folder, Pencil, Trash2, Check, X, Plus } from "@lucide/svelte";
  import { deleteCollectionMessage } from "$lib/collections/copy.js";
  import ConfirmAction from "./ConfirmAction.svelte";

  let {
    collections,
    error = "",
    oncreate,
    onrename,
    ondelete,
  }: {
    collections: { id: string; name: string; slug: string }[];
    error?: string;
    oncreate: (name: string) => void;
    onrename: (id: string, name: string) => void;
    ondelete: (id: string) => void;
  } = $props();

  let renameTarget = $state<string | null>(null);
  let renameDraft = $state("");
  let creating = $state(false);
  let draft = $state("");
  // Deleting is destructive, so the row's button only asks; the dialog acts.
  // The target outlives `confirming` so the closing dialog keeps its name.
  let pendingDelete = $state<{ id: string; name: string } | null>(null);
  let confirming = $state(false);

  function startRename(id: string, name: string) {
    renameTarget = id;
    renameDraft = name;
  }
  function submitRename(e: SubmitEvent) {
    e.preventDefault();
    const name = renameDraft.trim();
    if (name) onrename(renameTarget!, name);
    renameTarget = null;
  }
  function submitCreate(e: SubmitEvent) {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    oncreate(name);
    draft = "";
    creating = false;
  }
</script>

<section class="flex flex-col gap-2" aria-label="Manage collections">
  <h2 class="mb-2 text-lg font-medium text-muted-foreground">
    Manage collections
  </h2>
  <ul class="m-0 flex list-none flex-col gap-1 p-0">
    {#each collections as col (col.id)}
      <li class="group/row flex items-center justify-between gap-2 rounded-sm">
        {#if renameTarget === col.id}
          <form class="flex flex-1 items-center gap-1" onsubmit={submitRename}>
            <Input
              bind:value={renameDraft}
              placeholder="Collection name"
              aria-label="Rename collection"
            />
            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              aria-label="Save"><Check aria-hidden="true" /></Button
            >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Cancel"
              onclick={() => (renameTarget = null)}
              ><X aria-hidden="true" /></Button
            >
          </form>
        {:else}
          <a
            class="inline-flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm p-2 text-sm text-foreground no-underline hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
            href={resolve("/collections/[slug]", { slug: col.slug })}
          >
            <Folder
              class="size-4 flex-none text-muted-foreground"
              aria-hidden="true"
            />
            <span class="truncate">{col.name}</span>
          </a>
          <!-- Hover-only on fine pointers (reveals on row hover/focus); always
               visible on touch where there is no hover. -->
          <div
            class="flex gap-1 transition-opacity duration-150 motion-reduce:transition-none [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:group-focus-within/row:opacity-100"
          >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Rename ${col.name}`}
              onclick={() => startRename(col.id, col.name)}
              ><Pencil aria-hidden="true" /></Button
            >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${col.name}`}
              onclick={() => {
                pendingDelete = { id: col.id, name: col.name };
                confirming = true;
              }}><Trash2 aria-hidden="true" /></Button
            >
          </div>
        {/if}
      </li>
    {/each}
  </ul>

  <div>
    {#if creating}
      <form class="flex items-center gap-1" onsubmit={submitCreate}>
        <Input
          bind:value={draft}
          placeholder="New collection…"
          aria-label="New collection name"
        />
        <Button variant="outline" type="submit"
          ><Plus aria-hidden="true" /> Create</Button
        >
      </form>
    {:else}
      <Button variant="link" size="inline" onclick={() => (creating = true)}
        ><Plus aria-hidden="true" /> New collection</Button
      >
    {/if}
    {#if error}<p
        class="mt-1 text-sm text-[color-mix(in_srgb,var(--color-destructive)_70%,var(--color-text))]"
        role="alert"
      >
        {error}
      </p>{/if}
  </div>
</section>

<ConfirmAction
  open={confirming}
  title="Delete this collection?"
  message={deleteCollectionMessage(pendingDelete?.name ?? "")}
  confirmLabel="Delete"
  cancelLabel="Cancel"
  onConfirm={() => {
    confirming = false;
    if (pendingDelete) ondelete(pendingDelete.id);
  }}
  onCancel={() => (confirming = false)}
/>
