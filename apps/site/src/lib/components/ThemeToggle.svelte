<script lang="ts">
  import { onMount } from "svelte";
  import { currentTheme, setTheme, type Theme } from "$lib/theme";

  // Prerendered as light; synced with the boot script's choice on mount.
  let theme = $state<Theme>("light");
  onMount(() => {
    theme = currentTheme();
  });

  const next = $derived<Theme>(theme === "dark" ? "light" : "dark");

  function toggle() {
    theme = next;
    setTheme(theme);
  }
</script>

<button
  type="button"
  class="toggle"
  aria-label="Switch to {next} theme"
  onclick={toggle}
>
  {#if theme === "dark"}
    <!-- sun: shown in dark, switches to light -->
    <svg viewBox="0 0 24 24" aria-hidden="true"
      ><circle cx="12" cy="12" r="4" /><path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
      /></svg
    >
  {:else}
    <!-- moon: shown in light, switches to dark -->
    <svg viewBox="0 0 24 24" aria-hidden="true"
      ><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg
    >
  {/if}
</button>

<style>
  .toggle {
    display: inline-grid;
    place-items: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }
  .toggle:hover {
    color: var(--color-text);
    background: var(--color-accent-wash);
  }
  svg {
    width: var(--icon-md);
    height: var(--icon-md);
    fill: none;
    stroke: currentColor;
    stroke-width: var(--icon-stroke);
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
