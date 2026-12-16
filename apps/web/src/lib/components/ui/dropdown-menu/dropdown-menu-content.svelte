<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
  import { cn, type WithoutChildrenOrChild } from "$lib/utils.js";
  import DropdownMenuPortal from "./dropdown-menu-portal.svelte";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import type { ComponentProps } from "svelte";

  let {
    ref = $bindable(null),
    sideOffset = 4,
    // Keeps a gap to the window edge; the available height shrinks to match.
    collisionPadding = 8,
    align = "start",
    portalProps,
    class: className,
    children,
    ...restProps
  }: DropdownMenuPrimitive.ContentProps & {
    portalProps?: WithoutChildrenOrChild<
      ComponentProps<typeof DropdownMenuPortal>
    >;
  } = $props();
</script>

<DropdownMenuPortal {...portalProps}>
  <DropdownMenuPrimitive.Content
    bind:ref
    data-slot="dropdown-menu-content"
    {sideOffset}
    {collisionPadding}
    {align}
    class={cn(
      "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 ring-hairline bg-popover text-popover-foreground min-w-48 rounded-lg p-1 shadow-lg ring-1 duration-100 ease-out motion-reduce:animate-none z-50 origin-(--bits-dropdown-menu-content-transform-origin) overflow-hidden",
      className,
    )}
    {...restProps}
  >
    <!-- Long menus scroll inside the panel, capped at the room bits-ui
         reports below the trigger (less the panel's p-1). -->
    <ScrollArea
      viewportClass="max-h-[calc(var(--bits-dropdown-menu-content-available-height)-0.5rem)]"
    >
      {@render children?.()}
    </ScrollArea>
  </DropdownMenuPrimitive.Content>
</DropdownMenuPortal>
