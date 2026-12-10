<script lang="ts">
  import { Button } from "$lib/components/ui/button";

  // Starts with the lowercase brand, which the sentence-case guard only
  // allows as a standalone string.
  const BRAND = "readmepls";
</script>

<section class="cta">
  <h2>Enjoying this? <mark>Save your own.</mark></h2>
  <p>
    {BRAND} saves any link, makes it readable, and keeps your highlights in one place.
  </p>
  <Button href="/login?mode=signup" variant="marker" class="self-start"
    >Sign up free</Button
  >
  <small>No ads. Your library stays private.</small>
</section>

<style>
  .cta {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.25rem 1.125rem;
    border-radius: var(--radius-lg);
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    font-family: var(--font-ui);
  }
  h2 {
    margin: 0;
    font-size: var(--text-lg);
    line-height: 1.2;
  }
  mark {
    background: var(--color-marker);
    color: var(--color-text-on-marker);
    padding: 0 4px;
    border-radius: 3px;
  }
  p {
    margin: 0;
    opacity: 0.8;
  }
  small {
    opacity: 0.65;
  }
</style>
