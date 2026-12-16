<script lang="ts">
  import { resolve } from "$app/paths";
  import { PRO_STRIP } from "$lib/site";
</script>

<section class="pro-wrap">
  <div class="pro">
    <span class="badge">{PRO_STRIP.badge}</span>
    <div>
      <p>{PRO_STRIP.body}</p>
      <p class="byo">
        <a href={resolve("/docs") + "#api-key"}>{PRO_STRIP.byok}</a>
        {PRO_STRIP.providers}
      </p>
    </div>
  </div>
</section>

<style>
  .pro-wrap {
    max-width: 980px;
    margin: 0 auto;
    padding: 0.75rem 1rem 0;
  }
  .pro {
    display: flex;
    gap: 0.875rem;
    align-items: baseline;
    flex-wrap: wrap;
    padding: 1.125rem 1.375rem;
    border-radius: var(--radius-lg);
    box-shadow: inset 0 0 0 1px var(--color-hairline);
  }
  .badge {
    background: var(--color-marker);
    color: var(--color-text-on-marker);
    font-weight: var(--weight-medium);
    font-size: 0.8125rem;
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    white-space: nowrap;
  }
  p {
    color: var(--color-text-muted);
  }
  .byo {
    font-size: 0.8125rem;
    color: var(--color-text-subtle);
    margin-top: 4px;
  }
  .byo a {
    color: inherit;
    text-underline-offset: 3px;
  }
  @media (min-width: 48rem) {
    .pro-wrap {
      padding: 0.75rem 1.75rem 0;
    }
  }
</style>
