<script lang="ts">
  import BottomSheet from "$lib/components/ui/BottomSheet.svelte";
  import TagLine from "$lib/components/tags/TagLine.svelte";
  import {
    Folder,
    ExternalLink,
    Archive,
    Trash2,
    Tag,
    Share2,
    Check,
  } from "@lucide/svelte";
  import type { ReaderWidth } from "@readmepls/types";
  import ReaderWidthControl from "$lib/components/ReaderWidthControl.svelte";
  import type { CollectionSummary } from "$lib/collections/types.js";

  let {
    collections,
    memberOf,
    originalUrl,
    tagNames,
    onOpenTags,
    width,
    onWidth,
    onAddToCollection,
    onShare,
    onArchive,
    onDelete,
    open,
    onClose,
  }: {
    collections: CollectionSummary[];
    // Collections the article is already in: checked, and not added again.
    memberOf: Set<string>;
    originalUrl: string | null;
    tagNames: string[];
    onOpenTags: () => void;
    width?: ReaderWidth | undefined;
    onWidth?: ((width: ReaderWidth) => void) | undefined;
    onAddToCollection: (id: string) => void;
    // Absent when the article can't be shared (e.g. extraction failed).
    onShare?: (() => void) | undefined;
    onArchive: () => void;
    onDelete: () => void;
    open: boolean;
    onClose: () => void;
  } = $props();
</script>

<BottomSheet {open} {onClose} title="More">
  <ul class="rows">
    <li>
      <button data-testid="tags-row" onclick={onOpenTags}>
        <Tag class="icon-md" aria-hidden="true" />
        <span class="tags-label">Tags</span>
        {#if tagNames.length}
          <span class="tags-value"><TagLine names={tagNames} max={2} /></span>
        {:else}
          <span class="tags-value empty-hint">Add tags</span>
        {/if}
      </button>
    </li>
  </ul>

  <h3 class="section">Add to collection</h3>
  <ul class="rows">
    {#each collections as c (c.id)}
      {@const isMember = memberOf.has(c.id)}
      <li>
        <button
          data-testid="more-row"
          onclick={() => {
            if (!isMember) onAddToCollection(c.id);
          }}
        >
          <Folder class="icon-md" aria-hidden="true" />
          {c.name}
          <span class="count">{c.count}</span>
          {#if isMember}
            <Check class="icon-md" aria-hidden="true" data-member-check />
            <span class="sr-only">Already added</span>
          {/if}
        </button>
      </li>
    {:else}
      <li><p class="empty">No collections yet</p></li>
    {/each}
  </ul>

  {#if width && onWidth}
    <div class="max-sm:hidden">
      <h3 class="section">Text width</h3>
      <ReaderWidthControl value={width} onChange={onWidth} />
    </div>
  {/if}

  <ul class="rows bordered">
    {#if onShare}
      <li>
        <button data-testid="more-row" onclick={onShare}>
          <Share2 class="icon-md" aria-hidden="true" />
          Share
        </button>
      </li>
    {/if}
    {#if originalUrl}
      <li>
        <!-- eslint-disable svelte/no-navigation-without-resolve -- the article's own URL, off-site by definition -->
        <a
          data-testid="more-row"
          href={originalUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink class="icon-md" aria-hidden="true" />
          Open original
        </a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      </li>
    {/if}
    <li>
      <button data-testid="more-row" onclick={onArchive}>
        <Archive class="icon-md" aria-hidden="true" />
        Archive
      </button>
    </li>
    <li>
      <button class="danger" data-testid="more-row" onclick={onDelete}>
        <Trash2 class="icon-md" aria-hidden="true" />
        Delete
      </button>
    </li>
  </ul>
</BottomSheet>

<style>
  .section {
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    font-weight: var(--weight-medium);
    color: var(--color-text-muted);
    margin: var(--space-4) 0 var(--space-2);
  }
  .section:first-child {
    margin-top: 0;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  /* A hairline sets the article's own actions apart from the collections. */
  .rows.bordered {
    margin-top: var(--space-2);
    padding-top: var(--space-2);
    border-top: 1px solid var(--color-hairline);
  }
  .rows :global(a),
  .rows button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    /* Thumb-sized rows: the sheet is the phone's only route to these. */
    min-height: 48px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-md);
    background: none;
    font: inherit;
    font-family: var(--font-ui);
    font-size: var(--text-md);
    color: var(--color-text);
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }
  .rows :global(svg) {
    color: var(--color-text-muted);
  }
  .rows button:hover,
  .rows a:hover {
    background: var(--color-surface-muted);
  }
  .rows button:focus-visible,
  .rows a:focus-visible {
    outline: var(--focus-ring-width) solid var(--color-ring);
    outline-offset: calc(-1 * var(--focus-ring-width));
  }
  .rows .danger,
  .rows .danger :global(svg) {
    color: var(--color-danger);
  }
  .count {
    margin-left: auto;
    color: var(--color-text-subtle);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
  .tags-value {
    margin-left: auto;
    min-width: 0;
  }
  .empty-hint {
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
  .empty {
    margin: 0;
    padding: var(--space-2);
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    color: var(--color-text-muted);
  }
</style>
