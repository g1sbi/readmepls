<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui";
  import { cn } from "$lib/utils.js";
  import * as InputGroup from "$lib/components/ui/input-group/index.js";
  import SearchIcon from "@lucide/svelte/icons/search";

  let {
    ref = $bindable(null),
    class: className,
    value = $bindable(""),
    variant = "pill",
    ...restProps
  }: CommandPrimitive.InputProps & {
    /** pill: a rounded field (search palette, phone sheets). bar: the
     *  popover's top row, full width with a hairline under it. */
    variant?: "pill" | "bar" | "palette";
  } = $props();
</script>

<div
  data-slot="command-input-wrapper"
  data-variant={variant}
  class={variant === "bar" || variant === "palette"
    ? "border-b border-hairline"
    : "p-1 pb-0"}
>
  <InputGroup.Root
    class={variant === "palette"
      ? "h-11! rounded-none! border-0! bg-transparent! shadow-none! ring-0! *:data-[slot=input-group-addon]:pl-3! sm:h-12!"
      : variant === "bar"
        ? "h-11! rounded-none! border-0! bg-transparent! shadow-none! ring-0! *:data-[slot=input-group-addon]:pl-4!"
        : "bg-input/30 h-11! rounded-full! shadow-none! *:data-[slot=input-group-addon]:pl-2!"}
  >
    <CommandPrimitive.Input
      {value}
      data-slot="command-input"
      class={cn(
        "w-full text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...restProps}
    >
      {#snippet child({ props })}
        <InputGroup.Input {...props} bind:value bind:ref />
      {/snippet}
    </CommandPrimitive.Input>
    <InputGroup.Addon>
      <SearchIcon class="size-4 shrink-0 opacity-50" />
    </InputGroup.Addon>
  </InputGroup.Root>
</div>
