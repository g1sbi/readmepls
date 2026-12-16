<script lang="ts">
  import { resolve } from "$app/paths";
  import { APP_URL, GITHUB_URL } from "$lib/site";
  import Wordmark from "./Wordmark.svelte";
  import ThemeToggle from "./ThemeToggle.svelte";
</script>

<header class="nav">
  <a class="home" href={resolve("/")} aria-label="readmepls"><Wordmark /></a>
  <nav class="links">
    <ThemeToggle />
    <a href={resolve("/docs")}>Self-hosting</a>
    <a href={GITHUB_URL} rel="external">GitHub</a>
    <a class="btn" href={APP_URL} rel="external">Open the app</a>
  </nav>
</header>

<style>
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    flex-wrap: wrap;
    max-width: 1100px;
    margin: 0 auto;
    padding: 0.75rem 1rem;
  }
  .home {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    text-decoration: none;
  }
  .links {
    display: flex;
    align-items: center;
    gap: 0.25rem 1rem;
    flex-wrap: wrap;
    font-size: var(--text-sm);
  }
  .links a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--color-text-muted);
    text-decoration: none;
  }
  .links a:hover {
    color: var(--color-text);
  }
  .links .btn {
    min-height: 44px;
    padding: 0 0.875rem;
    border-radius: var(--radius-pill);
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    font-weight: var(--weight-medium);
  }
  .links .btn:hover {
    color: var(--color-text-inverse);
  }
  @media (min-width: 48rem) {
    .nav {
      padding: 1.125rem 1.75rem;
    }
  }
</style>
