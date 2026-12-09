<script lang="ts">
  // The brand is the one lowercase word in the product. It is split so the
  // tail can take the accent; callers pass the class for that tail.
  const BRAND = "readmepls";
  const SPLIT = 6;
  let { accentClass = "" }: { accentClass?: string } = $props();
</script>

{BRAND.slice(0, SPLIT)}<span class={accentClass}>{BRAND.slice(SPLIT)}</span>
