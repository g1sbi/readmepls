<script lang="ts">
  import { READER_WIDTHS, type ReaderWidth } from "@readmepls/types";
  import { readerWidthLabel } from "$lib/reader/width.js";
  import { Button } from "$lib/components/ui/button";

  let {
    value,
    onChange,
  }: { value: ReaderWidth; onChange: (w: ReaderWidth) => void } = $props();
</script>

<div class="flex flex-wrap gap-2" role="group" aria-label="Text width">
  {#each READER_WIDTHS as w (w)}
    <Button
      type="button"
      size="sm"
      variant={value === w ? "default" : "secondary"}
      aria-pressed={value === w}
      onclick={() => onChange(w)}
    >
      {readerWidthLabel[w]}
    </Button>
  {/each}
</div>
