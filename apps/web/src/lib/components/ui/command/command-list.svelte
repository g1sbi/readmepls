<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui";
  import { cn } from "$lib/utils.js";

  let {
    ref = $bindable(null),
    class: className,
    variant = "default",
    ...restProps
  }: CommandPrimitive.ListProps & {
    /** palette: fills the remaining dialog height and scrolls. */
    variant?: "default" | "palette";
  } = $props();
</script>

<CommandPrimitive.List
  bind:ref
  data-slot="command-list"
  class={cn(
    "no-scrollbar scroll-py-1 outline-none overflow-x-hidden overflow-y-auto",
    variant === "palette" ? "min-h-0 flex-1 p-2" : "max-h-72",
    className,
  )}
  {...restProps}
/>
