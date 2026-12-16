<script lang="ts">
  import { resolve } from "$app/paths";
  import { LINK_CARDS } from "$lib/site";
</script>

<section class="cards">
  {#each LINK_CARDS as card (card.title)}
    <!-- Internal routes go through resolve(); the app link is another origin. -->
    {#if card.href.startsWith("/")}
      <a class="card card-{card.tone}" href={resolve(card.href as "/docs")}>
        <span class="title">{card.title}</span>
        <span class="btn">{card.cta}</span>
      </a>
    {:else}
      <a class="card card-{card.tone}" href={card.href} rel="external">
        <span class="title">{card.title}</span>
        <span class="btn">{card.cta}</span>
      </a>
    {/if}
  {/each}
</section>

<style>
  .cards {
    max-width: 980px;
    margin: 0 auto;
    padding: 3rem 1rem 0;
    display: grid;
    grid-template-columns: 1fr;
    gap: 0.75rem;
  }
  .card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 3rem;
    min-height: 200px;
    padding: 1.75rem;
    border-radius: var(--radius-xl);
    text-decoration: none;
    transition: transform var(--dur-base) var(--ease-out);
  }
  .card:hover {
    transform: translateY(-3px);
  }
  .title {
    font-size: clamp(1.75rem, 5vw, 2.25rem);
    font-weight: var(--weight-bold);
    letter-spacing: -0.03em;
    line-height: 1;
    overflow-wrap: anywhere;
  }
  .btn {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 1.25rem;
    border-radius: var(--radius-pill);
    font-weight: var(--weight-medium);
    font-size: var(--text-sm);
  }
  .card-ink {
    background: var(--color-inverse);
    color: var(--color-text-inverse);
  }
  .card-ink .btn {
    background: var(--color-marker);
    color: var(--color-text-on-marker);
  }
  .card-marker {
    background: var(--color-marker);
    color: var(--color-text-on-marker);
  }
  /* Ink on yellow in both themes, so the button can't flip light in dark. */
  .card-marker .btn {
    background: var(--color-text-on-marker);
    color: var(--color-marker);
  }
  @media (min-width: 40rem) {
    .cards {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (min-width: 48rem) {
    .cards {
      padding: 3rem 1.75rem 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }
    .card:hover {
      transform: none;
    }
  }
</style>
