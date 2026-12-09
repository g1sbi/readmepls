<script lang="ts" module>
  import { tv, type VariantProps } from "tailwind-variants";

  // `line` is the Marker look: a 3px bar flush to its container's bottom edge,
  // marker ink on a sunken track. The indeterminate sweep uses the shimmer
  // motion tokens; under reduced motion it rests as a static half-filled bar.
  export const progressVariants = tv({
    slots: {
      root: "relative flex w-full items-center overflow-x-hidden",
      indicator: "size-full flex-1",
    },
    variants: {
      variant: {
        default: {
          root: "bg-muted h-1 rounded-full",
          indicator: "bg-primary transition-all",
        },
        line: {
          root: "bg-secondary absolute inset-x-0 bottom-0 h-[3px]",
          indicator: "bg-marker transition-transform",
        },
      },
      // Tone recolours the fill only; use it where a bar can run out (an allowance).
      tone: {
        default: {},
        warning: { indicator: "bg-warning" },
        danger: { indicator: "bg-destructive" },
      },
    },
    defaultVariants: { variant: "default", tone: "default" },
  });

  export type ProgressTone = VariantProps<typeof progressVariants>["tone"];
  export type ProgressVariant = VariantProps<
    typeof progressVariants
  >["variant"];
</script>

<script lang="ts">
  import { Progress as ProgressPrimitive } from "bits-ui";
  import { cn, type WithoutChildrenOrChild } from "$lib/utils.js";

  // `value` is 0–1 (a fraction), or null for indeterminate.
  let {
    ref = $bindable(null),
    class: className,
    variant = "default",
    tone = "default",
    value = null,
    ...restProps
  }: Omit<WithoutChildrenOrChild<ProgressPrimitive.RootProps>, "max"> & {
    variant?: ProgressVariant;
    tone?: ProgressTone;
  } = $props();

  const styles = $derived(progressVariants({ variant, tone }));
  // Callers pass raw reading progress, which can drift past 0–1 (scroll
  // overshoot, stale rows); clamp so the bar never over- or under-fills.
  const clamped = $derived(
    value === null || value === undefined
      ? null
      : Math.min(1, Math.max(0, value)),
  );
  const indeterminate = $derived(clamped === null);
</script>

<ProgressPrimitive.Root
  bind:ref
  data-slot="progress"
  class={cn(styles.root(), className)}
  value={clamped}
  max={1}
  {...restProps}
>
  <div
    data-slot="progress-indicator"
    class={cn(
      styles.indicator(),
      indeterminate &&
        "w-1/3 flex-none animate-[progress-sweep_var(--dur-shimmer)_var(--ease-in)_infinite] motion-reduce:w-1/2 motion-reduce:animate-none",
    )}
    style={indeterminate
      ? undefined
      : `transform: translateX(-${100 - 100 * (clamped ?? 0)}%)`}
  ></div>
</ProgressPrimitive.Root>
