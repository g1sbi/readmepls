<script lang="ts">
  import { untrack } from "svelte";
  import { ClientResponseError } from "pocketbase";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Spinner } from "$lib/components/ui/spinner/index.js";
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { page } from "$app/stores";
  import { resolve } from "$app/paths";
  import { browserPb } from "$lib/pb.js";
  import type { ArticleRecord } from "$lib/article/record.js";
  import { createCardActions } from "$lib/article/card-handlers.js";
  import { loadManualTagsByArticle } from "$lib/tags/actions.js";
  import CardGrid from "$lib/components/ui/CardGrid.svelte";
  import ArticleCard from "$lib/components/ArticleCard.svelte";
  import { goto } from "$app/navigation";
  import {
    deleteCollection,
    renameCollection,
  } from "$lib/collections/actions.js";
  import {
    deleteCollectionMessage,
    renameErrorCopy,
  } from "$lib/collections/copy.js";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import CollectionNameDialog from "$lib/components/CollectionNameDialog.svelte";
  import ConfirmAction from "$lib/components/ConfirmAction.svelte";
  import { ArrowLeft, MoreHorizontal, Pencil, Trash2 } from "@lucide/svelte";

  const pb = browserPb();
  // "ready" keeps showing its list through a background refresh; only opening a
  // collection goes back to "loading".
  let view = $state<"loading" | "ready" | "missing" | "error">("loading");
  let loadedName = $state("");
  let collectionId = $state("");
  let renaming = $state(false);
  let confirmingDelete = $state(false);
  let articles = $state<ArticleRecord[]>([]);
  let manualTags = $state<Record<string, string[]>>({});
  let actionError = $state("");
  let slug = $derived($page.params.slug);
  const collections = $derived(
    ($page.data.collections ?? []) as {
      id: string;
      name: string;
      slug: string;
    }[],
  );
  // The shell already knows the name, so the title needn't wait for the fetch.
  const name = $derived(
    loadedName || (collections.find((c) => c.slug === slug)?.name ?? ""),
  );
  const title = $derived(
    view === "missing" ? "Not found" : name || "Collection",
  );

  // The slug can change mid-fetch, and actions refetch too; only the newest
  // request may write the list.
  let loadSeq = 0;
  async function load(s: string) {
    const seq = ++loadSeq;
    // Use pb.filter binding to prevent injection
    const col = await pb
      .collection("collections")
      .getFirstListItem(pb.filter("slug = {:slug}", { slug: s }));
    const items = await pb.collection("collection_items").getFullList({
      // Use pb.filter binding for collection id — never raw interpolation
      filter: pb.filter("collection = {:cid}", { cid: col.id }),
      sort: "order",
      expand: "article.content.source",
    });
    // Map expanded records to ArticleRecord view-model, mirroring library/+page.svelte
    // Older data can hold the same article twice (no unique index); the keyed
    // grid needs each id once, so keep the first by order.
    const all = items
      .map((i) => i.expand?.article as ArticleRecord | undefined)
      .filter((a): a is ArticleRecord => a != null);
    const list = all.filter(
      (a, i) => all.findIndex((b) => b.id === a.id) === i,
    );
    if (seq !== loadSeq) return;
    // Tags are decoration: a failed lookup must not blank the list.
    const tags = await loadManualTagsByArticle(
      pb,
      list.map((a) => a.id),
    ).catch((err) => {
      console.error(err);
      return {} as Record<string, string[]>;
    });
    if (seq !== loadSeq) return;
    loadedName = col.name as string;
    collectionId = col.id;
    articles = list;
    manualTags = tags;
    view = "ready";
  }

  async function open(s: string) {
    view = "loading";
    loadedName = "";
    articles = [];
    manualTags = {};
    actionError = "";
    const pending = load(s);
    const seq = loadSeq;
    try {
      await pending;
    } catch (err) {
      // Moved on to another collection meanwhile: its own load reports.
      if (seq !== loadSeq) return;
      if (err instanceof ClientResponseError && err.status === 404) {
        view = "missing";
        return;
      }
      console.error(err);
      view = "error";
    }
  }

  $effect(() => {
    const s = slug;
    if (s) untrack(() => void open(s));
  });

  // The address follows the name, so both leave the current one behind.
  async function rename(next: string) {
    const res = await renameCollection(pb, collectionId, next);
    if (!res.ok) return renameErrorCopy[res.error];
    await goto(resolve("/collections/[slug]", { slug: res.slug }), {
      replaceState: true,
      invalidateAll: true,
    });
    // Same slug (only the case changed): no navigation, so no reload.
    loadedName = next.trim();
    return null;
  }

  async function remove() {
    confirmingDelete = false;
    actionError = "";
    try {
      await deleteCollection(pb, collectionId);
    } catch (err) {
      console.error(err);
      actionError = "Couldn't delete this collection. Try again.";
      return;
    }
    await goto(resolve("/collections"), {
      replaceState: true,
      invalidateAll: true,
    });
  }

  const cardActions = createCardActions(pb, {
    refresh: async () => {
      if (slug) await load(slug);
    },
    onError: (message) => (actionError = message),
  });
</script>

<svelte:head><title>{title}</title></svelte:head>
<div class="mx-auto max-w-(--width-prose)">
  <a
    class="text-muted-foreground hover:text-foreground mb-3 inline-flex min-h-11 items-center gap-1"
    href={resolve("/collections")}
    ><ArrowLeft class="icon-sm" aria-hidden="true" /> Collections</a
  >
  <PageHeader {title}>
    {#snippet actions()}
      {#if view === "ready"}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {...props}
                variant="outline"
                size="icon"
                aria-label="Collection actions"
                ><MoreHorizontal aria-hidden="true" /></Button
              >
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            <DropdownMenu.Item onSelect={() => (renaming = true)}>
              <Pencil class="icon-sm" aria-hidden="true" /> Rename
            </DropdownMenu.Item>
            <DropdownMenu.Separator />
            <DropdownMenu.Item
              variant="destructive"
              onSelect={() => (confirmingDelete = true)}
            >
              <Trash2 class="icon-sm" aria-hidden="true" /> Delete
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      {/if}
    {/snippet}
  </PageHeader>
  {#if actionError}
    <p class="text-destructive mb-3 text-sm" role="alert">{actionError}</p>
  {/if}
  {#if view === "loading"}
    <Spinner class="mx-auto my-8 size-6" />
  {:else if view === "missing"}
    <p class="text-muted-foreground py-8 text-center">
      This collection doesn't exist.
    </p>
  {:else if view === "error"}
    <div class="flex flex-col items-center gap-3 py-8">
      <p class="text-muted-foreground" role="alert">
        Couldn't load this collection.
      </p>
      <Button variant="outline" onclick={() => slug && open(slug)}
        >Try again</Button
      >
    </div>
  {:else if articles.length === 0}
    <p class="text-muted-foreground py-8 text-center">
      No articles in this collection yet.
    </p>
  {:else}
    <CardGrid>
      {#each articles as a (a.id)}
        <ArticleCard
          article={a}
          manualTags={manualTags[a.id] ?? []}
          {collections}
          {...cardActions}
        />
      {/each}
    </CardGrid>
  {/if}
</div>

<CollectionNameDialog
  open={renaming}
  title="Rename collection"
  submitLabel="Rename"
  initial={name}
  onSubmit={rename}
  onClose={() => (renaming = false)}
/>

<ConfirmAction
  open={confirmingDelete}
  title="Delete this collection?"
  message={deleteCollectionMessage(name)}
  onConfirm={remove}
  onCancel={() => (confirmingDelete = false)}
/>
