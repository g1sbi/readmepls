<!-- Highlighted text in its marker colour, as the reader draws it. -->
<script lang="ts">
  import type { HighlightColor } from "@readmepls/types";

  let {
    text,
    color,
    plain = false,
  }: {
    text: string;
    color: HighlightColor;
    /** No band: the highlight is no longer in the article. */
    plain?: boolean;
  } = $props();
</script>

<span class="band" data-color={color} data-plain={plain || undefined}
  >{text}</span
>

<style>
  /* The band rides the text's own lines, so it has to sit on an inline box. */
  .band {
    background-image: linear-gradient(transparent 30%, var(--hlc) 30%);
    background-repeat: no-repeat;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    padding-inline: 1px;
  }
  .band[data-color="terracotta"] {
    --hlc: var(--hl-terracotta);
  }
  .band[data-color="amber"] {
    --hlc: var(--hl-amber);
  }
  .band[data-color="sage"] {
    --hlc: var(--hl-sage);
  }
  .band[data-plain] {
    background-image: none;
  }
</style>
