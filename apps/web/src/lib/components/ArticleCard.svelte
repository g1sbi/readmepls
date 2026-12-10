<script lang="ts">
  import { Card } from "$lib/components/ui/card";
  import TagLine from "$lib/components/tags/TagLine.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Progress } from "$lib/components/ui/progress";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import SourcePill from "./ui/SourcePill.svelte";
  import ConfirmAction from "./ConfirmAction.svelte";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import {
    RotateCw,
    Trash2,
    MoreHorizontal,
    Archive,
    ArchiveRestore,
    FolderPlus,
    ExternalLink,
    Check,
  } from "@lucide/svelte";
  import { loadMembership } from "$lib/collections/membership.js";
  import { cn } from "$lib/utils.js";
  import { displayReason } from "$lib/article/failure-reason.js";
  import { deleteArticleMessage } from "$lib/article/delete-copy.js";
  import { deriveCardState } from "$lib/article/card-state.js";
  import { sourceView } from "$lib/source/source-view.js";
  import { cardTags } from "$lib/tags/card-tags.js";
  import { readTimeLabel, savedLabel } from "$lib/reader/read-meta.js";
  import { browserPb } from "$lib/pb.js";
  import { httpUrlOrNull } from "$lib/url/http-url.js";
  import { page } from "$app/stores";
  import { STARTED_THRESHOLD, FINISHED_THRESHOLD } from "@readmepls/core";
  import { resolve } from "$app/paths";

  // The subset of a content record this card renders. Structural (like the
  // ContentLike shapes in card-state.ts and source-view.ts) so the loosely
  // typed expand record the PocketBase SDK returns satisfies it without a cast.
  type CardContent = {
    title?: string;
    excerpt?: string;
    read_time?: number;
    failure_reason?: string | null;
    ai_tags_json?: string[];
    extract_status?: string;
    canonical_url?: string;
    expand?: { source?: unknown };
  };

  let {
    article,
    manualTags = [],
    onRetry,
    onDelete,
    collections,
    onAddToCollection,
    onArchive,
    onUnarchive,
  }: {
    article: {
      id: string;
      url: string;
      status?: string;
      progress?: number;
      created?: string;
      expand?: { content?: CardContent };
    };
    /** The user's own tags for this article; shown before AI tags. */
    manualTags?: string[];
    onRetry?: (id: string) => void;
    onDelete?: (id: string) => void;
    collections?: { id: string; name: string }[];
    onAddToCollection?: (articleId: string, collectionId: string) => void;
    onArchive?: (id: string) => void;
    onUnarchive?: (id: string) => void;
  } = $props();

  let confirming = $state(false);

  const pb = browserPb();
  // Collections this article is already in, fetched each time the menu opens
  // (cards are many; most menus are never opened).
  let memberOf = $state(new Set<string>());
  function onMenuOpenChange(open: boolean) {
    if (!open || !onAddToCollection) return;
    void loadMembership(pb, article.id).then((m) => (memberOf = m));
  }
  const content = $derived(article.expand?.content ?? null);
  const cardState = $derived(deriveCardState(content));
  const source = $derived(sourceView(pb, content));
  // AI tags are a Pro feature — a standard-tier viewer never sees them, even if
  // this shared content row has them (a pro-tier user may have captured the URL
  // first). See docs/superpowers/specs/2026-07-02-phase-8-tiering-entitlements-design.md §3.
  const isPro = $derived($page.data.tier === "pro");
  const tags = $derived(
    cardTags(manualTags, content?.ai_tags_json ?? [], isPro),
  );
  const isArchived = $derived(article.status === "archived");
  const processing = $derived(cardState === "processing");
  // Processing cards stay unclickable: there is nothing to read yet.
  const hasLink = $derived(!processing);
  const hasMenu = $derived(
    !!(onAddToCollection || onArchive || onUnarchive || onDelete),
  );
  const canRetry = $derived(
    !!onRetry && (cardState === "failed" || cardState === "partial"),
  );
  const progress = $derived(article.progress ?? 0);
  const finished = $derived(progress >= FINISHED_THRESHOLD);
  const reading = $derived(
    progress > STARTED_THRESHOLD && progress < FINISHED_THRESHOLD,
  );
  const title = $derived(
    processing ? withoutScheme(article.url) : content?.title || article.url,
  );
  const readTime = $derived(readTimeLabel(content?.read_time));
  const saved = $derived(article.created ? savedLabel(article.created) : "");

  // While saving there is no title yet; the URL minus its scheme reads as a
  // name without the noise.
  function withoutScheme(u: string): string {
    return u.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  }
</script>

<Card
  interactive={hasLink}
  class={cn(
    "gap-2 px-4 pt-3.5 pb-4",
    // The overlay is clipped by the card's overflow-hidden, so its focus ring
    // is drawn on the card instead.
    "has-[.card-link:focus-visible]:ring-ring has-[.card-link:focus-visible]:ring-2",
    isArchived && "bg-transparent",
  )}
>
  {#if hasLink}
    <!-- link-overlay: anchor covers the card; its aria-label is the title so the
         link's accessible name is the article title, not generic "open" -->
    <a
      class="card-link absolute inset-0 z-1 rounded-[inherit] outline-none"
      href={resolve("/read/[id]", { id: article.id })}
      aria-label={title}
    ></a>
  {/if}

  {#if source || hasMenu}
    <!-- The menu is positioned over this row's right end but sits last in the
         DOM, so tab order runs link → Retry → menu. -->
    <div class={cn("flex min-h-7 items-center", hasMenu && "pr-9")}>
      {#if source}
        <div data-slot="card-source" class="flex min-w-0">
          <SourcePill
            name={source.name}
            host={source.host}
            iconUrl={source.iconUrl}
          />
        </div>
      {/if}
    </div>
  {/if}

  <h3
    class={cn(
      "m-0 line-clamp-3 text-[1.0625rem] leading-[1.3] font-medium tracking-[-0.01em] [overflow-wrap:anywhere]",
      isArchived && "text-(--color-text-muted)",
    )}
  >
    {title}
  </h3>

  {#if processing}
    <Skeleton class="h-2.5 w-4/5" />
    <Skeleton class="h-2.5 w-1/2" />
  {:else if cardState === "failed"}
    <p class="m-0 text-sm text-(--color-text-muted)">
      {displayReason(content?.failure_reason) ?? "Couldn't save this page."}
    </p>
    {#if onRetry}
      <Button
        variant="outline"
        size="sm"
        class="z-2 mt-1 self-start"
        onclick={() => onRetry?.(article.id)}
        ><RotateCw class="icon-sm" aria-hidden="true" /> Retry</Button
      >
    {/if}
  {:else if content?.excerpt}
    <p
      class="m-0 line-clamp-2 text-sm leading-[1.45] text-(--color-text-muted) [overflow-wrap:anywhere]"
    >
      {content.excerpt}
    </p>
  {/if}

  {#if cardState !== "failed"}
    <!-- Facts are separated by a column gap, not " · " (matches ArticleMeta). -->
    <div
      data-slot="card-meta"
      class="card-meta mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[0.8125rem] text-(--color-text-subtle) tabular-nums"
    >
      {#if processing}
        <span>Saving…</span>
      {:else}
        {#if cardState === "partial"}
          <span class="inline-flex items-center gap-1.5"
            ><span
              class="bg-marker inline-block size-1.5 rounded-full"
              aria-hidden="true"
            ></span>Partial</span
          >
        {/if}
        {#if finished}<span class="text-(--color-text-muted)">Read</span>{/if}
        {#if isArchived}<span>Archived</span>{/if}
        {#if readTime}<span>{readTime}</span>{/if}
        {#if saved}<span>{saved}</span>{/if}
        <TagLine names={tags} max={3} size="meta" />
      {/if}
    </div>
  {/if}

  {#if processing}
    <Progress variant="line" value={null} aria-label="Saving" />
  {:else if reading}
    <Progress variant="line" value={progress} aria-label="Reading progress" />
  {/if}

  {#if hasMenu}
    <div class="absolute top-2.5 right-2 z-3">
      <DropdownMenu.Root onOpenChange={onMenuOpenChange}>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="ghost"
              size="icon-sm"
              aria-label="Article actions"
              ><MoreHorizontal class="icon-sm" aria-hidden="true" /></Button
            >
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content align="end">
          <DropdownMenu.Item
            onSelect={() => {
              const u = httpUrlOrNull(article.url);
              if (u) window.open(u, "_blank", "noopener,noreferrer");
            }}
          >
            <ExternalLink class="icon-sm" aria-hidden="true" /> Open original
          </DropdownMenu.Item>
          {#if canRetry}
            <DropdownMenu.Item onSelect={() => onRetry?.(article.id)}>
              <RotateCw class="icon-sm" aria-hidden="true" /> Retry
            </DropdownMenu.Item>
          {/if}
          <DropdownMenu.Separator />
          {#if onAddToCollection}
            <DropdownMenu.Label>Add to collection</DropdownMenu.Label>
            {#if collections && collections.length > 0}
              {#each collections as c (c.id)}
                {@const isMember = memberOf.has(c.id)}
                <DropdownMenu.Item
                  onSelect={() => {
                    if (!isMember) onAddToCollection?.(article.id, c.id);
                  }}
                >
                  <FolderPlus class="icon-sm" aria-hidden="true" />
                  {c.name}
                  {#if isMember}
                    <Check
                      class="icon-sm ml-auto"
                      aria-hidden="true"
                      data-member-check
                    />
                    <span class="sr-only">Already added</span>
                  {/if}
                </DropdownMenu.Item>
              {/each}
            {:else}
              <div class="text-muted-foreground px-3 py-2 text-sm">
                No collections yet
              </div>
            {/if}
          {/if}
          {#if onArchive || onUnarchive}
            {#if onAddToCollection}<DropdownMenu.Separator />{/if}
            {#if isArchived}
              <DropdownMenu.Item onSelect={() => onUnarchive?.(article.id)}>
                <ArchiveRestore class="icon-sm" aria-hidden="true" /> Unarchive
              </DropdownMenu.Item>
            {:else}
              <DropdownMenu.Item onSelect={() => onArchive?.(article.id)}>
                <Archive class="icon-sm" aria-hidden="true" /> Archive
              </DropdownMenu.Item>
            {/if}
          {/if}
          {#if onDelete}
            {#if onAddToCollection || onArchive || onUnarchive}<DropdownMenu.Separator
              />{/if}
            <DropdownMenu.Item
              variant="destructive"
              onSelect={() => (confirming = true)}
            >
              <Trash2 class="icon-sm" aria-hidden="true" /> Delete
            </DropdownMenu.Item>
          {/if}
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </div>
    {#if onDelete}
      <ConfirmAction
        open={confirming}
        title="Delete this article?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        message={deleteArticleMessage(title)}
        onConfirm={() => {
          confirming = false;
          onDelete?.(article.id);
        }}
        onCancel={() => (confirming = false)}
      />
    {/if}
  {/if}
</Card>
