<script lang="ts">
  import { getContext } from "svelte";
  import type { ThemePref } from "$lib/theme/theme.js";
  import type { ReaderWidthContext } from "$lib/reader/width.js";

  const width = getContext<ReaderWidthContext>("readerWidth");
  const theme = getContext<{ set: (t: ThemePref) => void }>("theme");
</script>

<button data-testid="set-wide" onclick={() => width.set("wide")}>Wide</button>
<button data-testid="set-light" onclick={() => theme.set("light")}>Light</button
>
