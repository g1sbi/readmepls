<script lang="ts">
  import type { Snippet } from "svelte";
  import { playAtCenter, replay } from "$lib/actions/playAtCenter";
  import "./demo.css";

  let {
    label,
    class: className = "",
    bar,
    children,
  }: {
    label: string;
    class?: string;
    bar?: Snippet;
    children: Snippet;
  } = $props();

  let root: HTMLElement;
</script>

<div class="demo {className}" bind:this={root} use:playAtCenter>
  <div class="demo-bar">
    <div class="demo-bar-main" aria-hidden="true">{@render bar?.()}</div>
    <button type="button" class="demo-replay" onclick={() => replay(root)}
      >↻ Replay</button
    >
  </div>
  <div role="img" aria-label={label}>
    <div aria-hidden="true">{@render children()}</div>
  </div>
</div>
