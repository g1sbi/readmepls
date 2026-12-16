<script lang="ts">
  import { resolve } from "$app/paths";
  import { FOOTER_LINE, GITHUB_URL } from "$lib/site";
  import Wordmark from "./Wordmark.svelte";
</script>

<footer>
  <span class="line"
    ><Wordmark /> <span aria-hidden="true">·</span> {FOOTER_LINE}</span
  >
  <nav class="links">
    <a href={GITHUB_URL} rel="external">GitHub</a>
    <a href={resolve("/docs")}>Self-hosting</a>
    <a href={resolve("/privacy")}>Privacy</a>
  </nav>
</footer>

<style>
  footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
    max-width: 1100px;
    margin: 0 auto;
    padding: 4rem 1rem 1.75rem;
    color: var(--color-text-muted);
    font-size: var(--text-sm);
  }
  .line {
    display: inline-flex;
    align-items: baseline;
    gap: 0.5rem;
  }
  .links {
    display: flex;
    gap: 1rem;
  }
  .links a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    text-decoration: none;
  }
  .links a:hover {
    color: var(--color-text);
  }
  @media (min-width: 48rem) {
    footer {
      padding: 4rem 1.75rem 1.75rem;
    }
  }
</style>
