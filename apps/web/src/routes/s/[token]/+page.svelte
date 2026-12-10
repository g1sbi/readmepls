<script lang="ts">
  import Wordmark from "$lib/components/Wordmark.svelte";
  import ShareCard from "$lib/components/share/ShareCard.svelte";
  import ShareCta from "$lib/components/share/ShareCta.svelte";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
</script>

<svelte:head>
  <title>{data.card.title} · readmepls</title>
  <meta name="robots" content="noindex" />
  <meta property="og:title" content={data.card.title} />
  <meta property="og:description" content={data.description} />
  <meta property="og:image" content={data.ogImage} />
  <meta property="og:url" content={data.ogUrl} />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="readmepls" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={data.card.title} />
  <meta name="twitter:description" content={data.description} />
  <meta name="twitter:image" content={data.ogImage} />
</svelte:head>

<main class="pub">
  <header class="top">
    <span class="brand"><Wordmark /></span>
    <span class="shared">Shared with you</span>
  </header>
  <ShareCard card={data.card} />
  {#if data.selfHosted}
    <a class="credit" href="https://readmepls.com">Shared with readmepls</a>
  {:else}
    <ShareCta />
  {/if}
</main>

<style>
  .pub {
    display: flex;
    flex-direction: column;
    gap: 1.125rem;
    max-width: 42.5rem;
    margin: 0 auto;
    padding: 1rem 1rem 1.75rem;
    font-family: var(--font-ui);
  }
  @media (min-width: 48rem) {
    .pub {
      padding: 2rem 1rem 3rem;
    }
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .brand {
    font-weight: 700;
    font-size: var(--text-md);
    background: linear-gradient(
      transparent 70%,
      var(--color-marker) 70%,
      var(--color-marker) 95%,
      transparent 95%
    );
  }
  .shared {
    color: var(--color-text-subtle);
    font-size: var(--text-sm);
  }
  .credit {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 2.75rem;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
