<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { prefersReducedMotion } from "$lib/motion";

  let {
    phrases,
    intervalMs = 4000,
  }: { phrases: string[]; intervalMs?: number } = $props();

  let index = $state(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  onMount(() => {
    if (prefersReducedMotion() || phrases.length < 2) return;
    timer = setInterval(() => {
      index = (index + 1) % phrases.length;
    }, intervalMs);
  });
  onDestroy(() => {
    if (timer) clearInterval(timer);
  });
</script>

<!-- decorative animation; the page's visually-hidden <h1> carries the real heading -->
<p class="greeting mb-5 min-h-[1.4em] text-xl md:text-2xl" aria-hidden="true">
  {#key index}
    <span
      class="animate-in fade-in-0 slide-in-from-bottom-1 inline-block duration-300 motion-reduce:animate-none"
      >{phrases[index]}</span
    >
  {/key}
</p>
