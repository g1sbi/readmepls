<script lang="ts">
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { Button } from "$lib/components/ui/button";
  import {
    MoreHorizontal,
    Folder,
    ExternalLink,
    Archive,
    Share2,
    Trash2,
    Check,
  } from "@lucide/svelte";
  import { READER_WIDTHS, type ReaderWidth } from "@readmepls/types";
  import { readerWidthLabel } from "$lib/reader/width.js";
  import type { CollectionSummary } from "$lib/collections/types.js";

  let {
    collections,
    memberOf,
    originalUrl,
    width,
    onWidth,
    onAddToCollection,
    onShare,
    onArchive,
    onDelete,
  }: {
    collections: CollectionSummary[];
    // Collections the article is already in: checked, and not added again.
    memberOf: Set<string>;
    originalUrl: string | null;
    width?: ReaderWidth | undefined;
    onWidth?: ((width: ReaderWidth) => void) | undefined;
    onAddToCollection: (id: string) => void;
    // Absent when the article can't be shared (e.g. extraction failed).
    onShare?: (() => void) | undefined;
    onArchive: () => void;
    onDelete: () => void;
  } = $props();
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        variant="ghost"
        size="icon-sm"
        aria-label="Article actions"
      >
        <MoreHorizontal class="icon-md" aria-hidden="true" />
      </Button>
    {/snippet}
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end" class="min-w-56">
    <DropdownMenu.Group>
      <DropdownMenu.GroupHeading>Add to collection</DropdownMenu.GroupHeading>
      {#each collections as c (c.id)}
        {@const isMember = memberOf.has(c.id)}
        <DropdownMenu.Item
          onSelect={() => {
            if (!isMember) onAddToCollection(c.id);
          }}
        >
          <Folder class="icon-sm" aria-hidden="true" />
          {c.name}
          <span class="text-muted-foreground ml-auto text-xs tabular-nums"
            >{c.count}</span
          >
          {#if isMember}
            <Check class="icon-sm" aria-hidden="true" data-member-check />
            <span class="sr-only">Already added</span>
          {/if}
        </DropdownMenu.Item>
      {:else}
        <p class="text-muted-foreground px-3 py-2 text-sm">
          No collections yet
        </p>
      {/each}
    </DropdownMenu.Group>
    <DropdownMenu.Separator />
    {#if width && onWidth}
      <!-- The menu stays open on a pick, so the text can be compared live. -->
      <DropdownMenu.Group>
        <DropdownMenu.GroupHeading>Text width</DropdownMenu.GroupHeading>
        <DropdownMenu.RadioGroup
          value={width}
          onValueChange={(w) => onWidth(w as ReaderWidth)}
        >
          {#each READER_WIDTHS as w (w)}
            <DropdownMenu.RadioItem value={w}
              >{readerWidthLabel[w]}</DropdownMenu.RadioItem
            >
          {/each}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Group>
      <DropdownMenu.Separator />
    {/if}
    {#if onShare}
      <DropdownMenu.Item onSelect={onShare}>
        <Share2 class="icon-sm" aria-hidden="true" />
        Share
      </DropdownMenu.Item>
    {/if}
    {#if originalUrl}
      <DropdownMenu.Item
        onSelect={() =>
          window.open(originalUrl, "_blank", "noopener,noreferrer")}
      >
        <ExternalLink class="icon-sm" aria-hidden="true" />
        Open original
      </DropdownMenu.Item>
    {/if}
    <DropdownMenu.Item onSelect={onArchive}>
      <Archive class="icon-sm" aria-hidden="true" />
      Archive
    </DropdownMenu.Item>
    <DropdownMenu.Separator />
    <DropdownMenu.Item variant="destructive" onSelect={onDelete}>
      <Trash2 class="icon-sm" aria-hidden="true" />
      Delete
    </DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
