<script lang="ts">
  import { cn } from "$lib/utils.js";
  import { Command as CommandPrimitive } from "bits-ui";

  export type CommandRootApi = CommandPrimitive.Root;

  let {
    api = $bindable(null),
    ref = $bindable(null),
    value = $bindable(""),
    class: className,
    variant = "default",
    ...restProps
  }: CommandPrimitive.RootProps & {
    api?: CommandRootApi | null;
    /** palette: flush inside a palette dialog (no padding or own radius). */
    variant?: "default" | "palette";
  } = $props();
</script>

<CommandPrimitive.Root
  bind:this={api}
  bind:value
  bind:ref
  data-slot="command"
  data-variant={variant}
  class={cn(
    "bg-popover text-popover-foreground flex size-full min-h-0 flex-col overflow-hidden",
    variant === "palette" ? "rounded-none p-0" : "rounded-xl! p-1",
    className,
  )}
  {...restProps}
/>
