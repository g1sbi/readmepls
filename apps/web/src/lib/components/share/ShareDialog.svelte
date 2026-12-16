<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { buildShareCard } from "@readmepls/core";
  import { WIDE_QUERY } from "$lib/shell/nav.js";
  import * as Dialog from "$lib/components/ui/dialog";
  import BottomSheet from "$lib/components/ui/BottomSheet.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";
  import { Switch } from "$lib/components/ui/switch";
  import { Spinner } from "$lib/components/ui/spinner";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { createShare, updateShare, stopShare } from "$lib/share/client.js";
  import type { Share } from "$lib/share/client.js";
  import ShareCard from "./ShareCard.svelte";

  let {
    open,
    articleId,
    preview,
    onClose,
  }: {
    open: boolean;
    articleId: string;
    // Raw PocketBase records the reader already holds; buildShareCard parses.
    preview: { article: unknown; content: unknown; highlights: unknown[] };
    onClose: () => void;
  } = $props();

  const wide = new MediaQuery(WIDE_QUERY);

  let share = $state<Share | null>(null);
  // Saves run one at a time, so the server sees toggles in click order and a
  // slow answer to an earlier one can't overwrite a later optimistic state.
  // Queued saves always send: closing the dialog must not drop a toggle the
  // user already made. `session` ticks on every open/close, and only guards
  // writing a late answer back into UI state that belongs to a newer opening.
  let saves: Promise<void> = Promise.resolve();
  let inFlight = 0;
  let session = 0;

  let error = $state("");
  let highlightsOn = $state(true);
  let notesOn = $state(true);
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  // One create per opening; the API returns the existing share if there is one.
  $effect(() => {
    session++;
    if (!open) {
      share = null;
      error = "";
      copied = false;
      return;
    }
    // Closing while this create is in flight still leaves the share created
    // server-side; the link just isn't shown. Known, accepted.
    // Queued behind pending saves: a toggle made before a close-and-reopen
    // may not have reached the server yet, and reading first would show the
    // share as it was before that toggle.
    let live = true;
    saves
      .then(() => createShare(fetch, articleId))
      .then((r) => {
        if (!live) return;
        if (r.ok) {
          share = r.share;
          highlightsOn = r.share.include_highlights;
          notesOn = r.share.include_notes;
        } else {
          error = r.message;
        }
      });
    return () => {
      live = false;
    };
  });

  // Notes only count while highlights are on.
  const card = $derived(
    buildShareCard({
      ...preview,
      includeHighlights: highlightsOn,
      includeNotes: highlightsOn && notesOn,
    }),
  );
  const canNativeShare = $derived(
    typeof navigator !== "undefined" && typeof navigator.share === "function",
  );

  function toggle(key: "include_highlights" | "include_notes", value: boolean) {
    if (!share) return;
    const token = share.token;
    const mine = session;
    const prevHighlights = highlightsOn;
    const prevNotes = notesOn;
    error = "";
    // Optimistic: the preview answers at once; the server's word wins after.
    if (key === "include_highlights") {
      highlightsOn = value;
      if (!value) notesOn = false;
    } else notesOn = value;
    inFlight++;
    saves = saves.then(async () => {
      let r: Awaited<ReturnType<typeof updateShare>>;
      try {
        r = await updateShare(fetch, token, { [key]: value });
      } catch {
        r = { ok: false, message: "Couldn't update the share. Try again." };
      }
      inFlight--;
      if (mine !== session) return;
      if (r.ok) {
        share = r.share;
        // Only the last queued save may restate state; earlier answers would
        // clobber toggles that are still waiting their turn.
        if (inFlight === 0) {
          highlightsOn = r.share.include_highlights;
          notesOn = r.share.include_notes;
        }
      } else {
        if (inFlight === 0 && share) {
          // Nothing else pending: fall back to what the server last confirmed,
          // so back-to-back failures can't strand a stale optimistic value.
          highlightsOn = share.include_highlights;
          notesOn = share.include_notes;
        } else if (key === "include_highlights") {
          // Revert just what this toggle touched.
          highlightsOn = prevHighlights;
          notesOn = prevNotes;
        } else notesOn = prevNotes;
        error = r.message;
      }
    });
  }

  async function copy() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.url);
    } catch {
      // No clipboard on plain-http origins, or permission denied.
      error = "Couldn't copy the link. Copy it from the field above.";
      return;
    }
    error = "";
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 2000);
  }

  async function nativeShare() {
    if (!share) return;
    try {
      await navigator.share({ url: share.url, title: card.title });
    } catch {
      // Dismissing the system share sheet rejects; that isn't an error.
    }
  }

  // Queued behind pending saves so a PATCH can't land after the DELETE.
  function stop() {
    if (!share) return;
    const token = share.token;
    const mine = session;
    saves = saves
      .then(async () => {
        const r = await stopShare(fetch, token);
        if (mine !== session) return;
        if (r.ok) onClose();
        else error = r.message;
      })
      .catch(() => {});
  }

  const onOpenChange = (next: boolean) => {
    if (!next) onClose();
  };
</script>

{#snippet body()}
  {#if share}
    <div class="flex flex-col gap-4">
      <p class="text-muted-foreground text-sm">This is what people will see</p>
      <ShareCard {card} compact />

      <div class="flex flex-col">
        <Label for="share-highlights" class="min-h-11 justify-between">
          Include my highlights
          <Switch
            id="share-highlights"
            checked={highlightsOn}
            onCheckedChange={(v) => toggle("include_highlights", v)}
          />
        </Label>
        <Label for="share-notes" class="min-h-11 justify-between">
          Include my notes
          <Switch
            id="share-notes"
            checked={highlightsOn && notesOn}
            disabled={!highlightsOn}
            onCheckedChange={(v) => toggle("include_notes", v)}
          />
        </Label>
      </div>

      <Input readonly value={share.url} aria-label="Share link" />
      <div class="flex flex-wrap gap-2">
        <Button onclick={copy}>{copied ? "Copied" : "Copy link"}</Button>
        {#if canNativeShare}
          <Button variant="secondary" onclick={nativeShare}>Share…</Button>
        {/if}
      </div>
      <Button
        variant="link"
        size="inline"
        class="text-destructive self-start"
        onclick={stop}>Stop sharing</Button
      >
    </div>
  {:else if !error}
    <div class="flex justify-center py-8"><Spinner /></div>
  {/if}
  {#if error}
    <p role="alert" class="text-destructive text-sm">{error}</p>
  {/if}
{/snippet}

{#if wide.current}
  <Dialog.Root {open} {onOpenChange}>
    <!-- The panel never scrolls itself: the custom scrollbar runs inside the
         body, below the header, and the rounded corners stay intact. -->
    <Dialog.Content class="gap-0 overflow-hidden p-0 sm:max-w-md">
      <Dialog.Header class="px-6 pt-6 pb-4">
        <Dialog.Title>Share this article</Dialog.Title>
      </Dialog.Header>
      <ScrollArea viewportClass="max-h-[calc(90dvh-4.5rem)]">
        <div class="px-6 pb-6">
          {@render body()}
        </div>
      </ScrollArea>
    </Dialog.Content>
  </Dialog.Root>
{:else}
  <BottomSheet {open} {onClose} title="Share this article">
    {@render body()}
  </BottomSheet>
{/if}
