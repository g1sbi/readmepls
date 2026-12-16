<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui";
  import { cn } from "$lib/utils.js";
  import { ScrollArea } from "$lib/components/ui/scroll-area";

  let {
    ref = $bindable(null),
    class: className,
    variant = "default",
    viewportClass,
    children,
    ...restProps
  }: CommandPrimitive.ListProps & {
    /** palette: fills the remaining dialog height and scrolls. */
    variant?: "default" | "palette";
    /** Overrides the scroll viewport's cap (default: max-h-72). */
    viewportClass?: string;
  } = $props();
</script>

<!-- The list itself never scrolls: the shared ScrollArea inside it does, so
     keyboard navigation's scrollIntoView lands on a themed scrollbar. -->
<CommandPrimitive.List
  bind:ref
  data-slot="command-list"
  class={cn(
    "outline-none",
    variant === "palette" && "flex min-h-0 flex-1 flex-col",
    className,
  )}
  {...restProps}
>
  {#if variant === "palette"}
    <ScrollArea fill {viewportClass}>
      <div class="scroll-py-1 p-2">{@render children?.()}</div>
    </ScrollArea>
  {:else}
    <ScrollArea viewportClass={viewportClass ?? "max-h-72"}>
      {@render children?.()}
    </ScrollArea>
  {/if}
</CommandPrimitive.List>
