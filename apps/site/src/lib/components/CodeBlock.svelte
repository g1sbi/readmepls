<script lang="ts">
  let { code }: { code: string } = $props();
  let copied = $state(false);

  async function copy() {
    await navigator.clipboard.writeText(code);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<div class="code-block">
  <button class="copy" type="button" onclick={copy}
    >{copied ? "Copied" : "Copy"}</button
  >
  <pre><code>{code}</code></pre>
</div>

<style>
  .code-block {
    position: relative;
    text-align: left;
    background: var(--color-surface-sunken);
    border-radius: var(--radius-lg);
    padding: 1.25rem;
    padding-right: 5.5rem;
    overflow-x: auto;
    /* Same thin, token-coloured bar as the page (scrollbar.css). */
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--color-text) 20%, transparent)
      transparent;
  }
  pre {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 0.8125rem;
    line-height: 1.5;
    white-space: pre;
    color: var(--color-text);
  }
  .copy {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    min-height: 36px;
    font: inherit;
    font-weight: var(--weight-medium);
    font-size: var(--text-xs);
    border: 0;
    box-shadow: inset 0 0 0 1px var(--color-hairline);
    border-radius: var(--radius-pill);
    background: var(--color-surface);
    color: var(--color-text);
    padding: 0 0.9rem;
    cursor: pointer;
  }
  .copy:hover {
    background: var(--color-accent-wash);
  }
</style>
