<script lang="ts">
  import * as Command from "./index.js";
  let {
    variant,
    indicator,
  }: { variant?: "pill" | "bar"; indicator?: boolean } = $props();
</script>

<Command.Root>
  <Command.Input {variant} placeholder="Find" />
  <Command.List>
    <Command.Item value="a" {indicator}>Alpha</Command.Item>
  </Command.List>
</Command.Root>
