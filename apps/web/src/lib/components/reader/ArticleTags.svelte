<script lang="ts">
  import * as Popover from "$lib/components/ui/popover";
  import { Button } from "$lib/components/ui/button";
  import { Plus } from "@lucide/svelte";
  import TagLine from "$lib/components/tags/TagLine.svelte";
  import TagPicker from "$lib/components/tags/TagPicker.svelte";
  import type { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";

  let {
    ctl,
    isDesktop,
    onOpenSheet,
  }: {
    ctl: ArticleTagsController;
    isDesktop: boolean;
    onOpenSheet: () => void;
  } = $props();

  let open = $state(false);
  let trigger = $state<HTMLElement | null>(null);

  // The trigger reads as one more word in the tag line, not a button block.
  const addTag = "text-muted-foreground font-normal hover:bg-transparent";

  function openPicker() {
    if (!isDesktop) return onOpenSheet();
    open = true;
    void ctl.loadAll();
  }
  function onOpenChange(next: boolean) {
    open = next;
    if (next) void ctl.loadAll();
    else ctl.clearError();
  }
  // Opened from a tag (not the trigger), bits-ui has no trigger-initiated
  // focus to restore, so always send focus back to the "Tag" trigger.
  function onCloseAutoFocus(e: Event) {
    e.preventDefault();
    trigger?.focus();
  }
</script>

<TagLine names={ctl.names} onTagClick={openPicker}>
  {#snippet trailing()}
    {#if isDesktop}
      <Popover.Root {open} {onOpenChange}>
        <Popover.Trigger>
          {#snippet child({ props })}
            <Button
              {...props}
              bind:ref={trigger}
              variant="ghost"
              size="inline"
              class={addTag}
              aria-label="Edit tags"
            >
              <Plus aria-hidden="true" />Tag
            </Button>
          {/snippet}
        </Popover.Trigger>
        <Popover.Content
          class="w-[288px] overflow-hidden rounded-[16px] p-0 shadow-xl"
          align="start"
          sideOffset={6}
          {onCloseAutoFocus}
        >
          <TagPicker
            variant="popover"
            onArticle={ctl.onArticleOptions}
            all={ctl.all ?? []}
            loading={ctl.loading}
            error={ctl.error}
            onToggle={(t, on) => ctl.toggle(t, on)}
            onCreate={(name) => ctl.create(name)}
          />
        </Popover.Content>
      </Popover.Root>
    {:else}
      <Button
        variant="ghost"
        size="inline"
        class={addTag}
        aria-label="Edit tags"
        onclick={onOpenSheet}
      >
        <Plus aria-hidden="true" />Tag
      </Button>
    {/if}
  {/snippet}
</TagLine>
