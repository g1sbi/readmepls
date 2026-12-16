<script lang="ts">
  import { onMount } from "svelte";
  import { resolve } from "$app/paths";
  import { APP_URL, HERO } from "$lib/site";
  import HeroDemo from "./demo/HeroDemo.svelte";

  // The highlighted phrase draws in on load; marker.css renders it already
  // drawn under reduced motion.
  let drawn = $state(false);
  onMount(() => {
    requestAnimationFrame(() => (drawn = true));
  });
</script>

<section class="hero">
  <h1>
    {HERO.before}<span class="marker-swipe" class:is-drawn={drawn}
      >{HERO.highlight}</span
    >{HERO.after}
  </h1>
  <p class="sub">{HERO.sub}</p>
  <div class="cta">
    <a class="btn btn-ink" href={APP_URL} rel="external">Open the app</a>
    <a class="btn btn-ghost" href={resolve("/docs")}>Self-hosting guide</a>
  </div>
  <HeroDemo />
</section>

<style>
  .hero {
    max-width: 980px;
    margin: 0 auto;
    padding: 3rem 1rem 0;
    text-align: center;
  }
  h1 {
    font-size: clamp(2.5rem, 7vw, 3.75rem);
    line-height: 1;
    letter-spacing: -0.035em;
    font-weight: var(--weight-bold);
    max-width: 15ch;
    margin: 0 auto 1.125rem;
    text-wrap: balance;
  }
  .sub {
    color: var(--color-text-muted);
    max-width: 50ch;
    margin: 0 auto 1.5rem;
    font-size: clamp(1rem, 2.5vw, 1.125rem);
  }
  .cta {
    display: flex;
    gap: 0.625rem;
    justify-content: center;
    flex-wrap: wrap;
    margin-bottom: 2.5rem;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 1.25rem;
    border-radius: var(--radius-pill);
    font-weight: var(--weight-medium);
    font-size: var(--text-sm);
    text-decoration: none;
  }
  .btn-ink {
    background: var(--color-inverse);
    color: var(--color-text-inverse);
  }
  .btn-ghost {
    box-shadow: inset 0 0 0 1px var(--color-hairline);
  }
  .btn-ghost:hover {
    background: var(--color-accent-wash);
  }
  @media (min-width: 48rem) {
    .hero {
      padding: 3.5rem 1.75rem 0;
    }
  }
</style>
