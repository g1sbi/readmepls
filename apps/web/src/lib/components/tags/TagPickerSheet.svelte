<script lang="ts">
  import BottomSheet from "$lib/components/ui/BottomSheet.svelte";
  import TagPicker from "./TagPicker.svelte";
  import type { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";

  let {
    ctl,
    open,
    onClose,
  }: { ctl: ArticleTagsController; open: boolean; onClose: () => void } =
    $props();

  $effect(() => {
    if (open) void ctl.loadAll();
  });

  function close() {
    ctl.clearError();
    onClose();
  }
</script>

<BottomSheet {open} onClose={close} title="Tags" doneLabel="Done">
  <TagPicker
    variant="sheet"
    onArticle={ctl.onArticleOptions}
    all={ctl.all ?? []}
    loading={ctl.loading}
    error={ctl.error}
    onToggle={(t, on) => ctl.toggle(t, on)}
    onCreate={(name) => ctl.create(name)}
  />
</BottomSheet>
