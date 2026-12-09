<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui";
  import { cn } from "$lib/utils.js";
  import CheckIcon from "@lucide/svelte/icons/check";

  let {
    ref = $bindable(null),
    class: className,
    children,
    indicator = true,
    variant = "default",
    ...restProps
  }: CommandPrimitive.ItemProps & {
    /** The trailing check for a selected item; off for rows that tick elsewhere. */
    indicator?: boolean;
    /** palette: a wrapping row (title, source, snippet) for search results. */
    variant?: "default" | "palette";
  } = $props();
</script>

<CommandPrimitive.Item
  bind:ref
  data-slot="command-item"
  data-variant={variant}
  class={cn(
    "group/command-item data-selected:bg-muted data-selected:text-foreground data-selected:*:[svg]:text-foreground relative flex min-h-11 cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
    variant === "palette" && "flex-wrap items-baseline gap-x-2 rounded-md!",
    className,
  )}
  {...restProps}
>
  {@render children?.()}
  {#if indicator}
    <CheckIcon
      class="cn-command-item-indicator ml-auto opacity-0 group-has-[[data-slot=command-shortcut]]/command-item:hidden group-data-[checked=true]/command-item:opacity-100"
    />
  {/if}
</CommandPrimitive.Item>
