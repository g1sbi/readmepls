<script lang="ts" module>
  import { cn, type WithElementRef } from "$lib/utils.js";
  import type {
    HTMLAnchorAttributes,
    HTMLButtonAttributes,
  } from "svelte/elements";
  import { type VariantProps, tv } from "tailwind-variants";

  // Hit-area extension: sizes under 44px grow an invisible ::after so the tap
  // target is 36px + 2x4px = 44px without changing the visual size.
  export const hitArea =
    "relative after:absolute after:-inset-1 after:content-['']";

  // Wrapper-button class for interactive chips: hit area + press feedback; the
  // child chip Badge reads `group-hover` for the fine-pointer hover tint.
  export const chipButton = `group ${hitArea} cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background transition-transform duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100`;

  export const buttonVariants = tv({
    base: "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap no-underline outline-none select-none transition-[background-color,transform,box-shadow] duration-150 ease-out active:scale-[0.97] active:ease-bounce focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        marker: "bg-marker text-marker-foreground hover:brightness-95",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline:
          "bg-transparent text-foreground ring-1 ring-hairline hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        // Raised card pill for quick-action tiles. The lift is gated to hover-
        // capable pointers so it doesn't stick after a tap on touch screens.
        tile: "bg-card text-foreground ring-1 ring-hairline shadow-sm transition-[background-color,transform,translate,box-shadow] hover:bg-accent [@media(hover:hover)]:hover:-translate-y-px [@media(hover:hover)]:hover:shadow-md",
        // Text is danger mixed toward ink: raw danger on the tint is ~4.0:1 in
        // light mode (fails AA); the mix clears 4.5:1 on every surface.
        destructive:
          "bg-destructive/10 text-[color-mix(in_srgb,var(--color-destructive)_70%,var(--color-text))] hover:bg-destructive/20",
        link: "text-foreground underline decoration-marker decoration-2 underline-offset-[3px] hover:decoration-4",
      },
      size: {
        default: "h-11 px-5 text-sm",
        sm: `h-9 px-4 text-sm ${hitArea}`,
        lg: "h-12 px-6 text-base",
        icon: "size-11",
        "icon-sm": `size-9 ${hitArea}`,
        // Reads as one more word in a text line; min-h-11 keeps the 44px target.
        inline: `h-auto min-h-11 px-0 gap-1 text-sm ${hitArea}`,
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  });

  export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
  export type ButtonSize = VariantProps<typeof buttonVariants>["size"];

  export type ButtonProps = WithElementRef<HTMLButtonAttributes> &
    WithElementRef<HTMLAnchorAttributes> & {
      variant?: ButtonVariant;
      size?: ButtonSize;
    };
</script>

<script lang="ts">
  let {
    class: className,
    variant = "default",
    size = "default",
    ref = $bindable(null),
    href = undefined,
    type = "button",
    disabled,
    children,
    ...restProps
  }: ButtonProps = $props();
</script>

{#if href}
  <a
    bind:this={ref}
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    href={disabled ? undefined : href}
    aria-disabled={disabled}
    role={disabled ? "link" : undefined}
    tabindex={disabled ? -1 : undefined}
    {...restProps}
  >
    {@render children?.()}
  </a>
{:else}
  <button
    bind:this={ref}
    data-slot="button"
    class={cn(buttonVariants({ variant, size }), className)}
    {type}
    {disabled}
    {...restProps}
  >
    {@render children?.()}
  </button>
{/if}
