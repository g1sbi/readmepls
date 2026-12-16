<script lang="ts">
  import DemoPlayer from "./DemoPlayer.svelte";
</script>

<!-- Draws the extension's popup (apps/extension) and its "pls" toolbar icon. -->
<DemoPlayer
  label="On the Wikipedia page, the readmepls Chrome extension saves the page to the library in one click."
>
  {#snippet bar()}
    <span class="url">en.wikipedia.org/wiki/Navier–Stokes_equations</span><span
      class="icon">pls</span
    >
  {/snippet}
  <div class="demo-stage">
    <div class="page">
      <b>Navier–Stokes equations</b><i></i><i></i><i class="short"></i><i></i><i
        class="short"
      ></i>
    </div>
    <div class="pop">
      <span class="pop-h">Save to readmepls</span><b>Navier–Stokes equations</b
      ><span class="demo-meta">en.wikipedia.org</span>
      <span class="btn"
        ><span class="s1">Save page</span><span class="s2">Saving…</span><span
          class="s3">Saved to your library ✓</span
        ></span
      >
    </div>
  </div>
</DemoPlayer>

<style>
  .url {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 6px 12px;
    border-radius: var(--radius-pill);
    background: var(--color-surface-sunken);
    color: var(--color-text-muted);
    font-size: var(--text-xs);
  }
  .icon {
    flex-shrink: 0;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: var(--radius-xs);
    background: var(--color-marker);
    color: var(--color-text-on-marker);
    font-weight: var(--weight-bold);
    font-size: 0.75rem;
    letter-spacing: -0.05em;
    animation-name: press;
  }
  .page {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 0.5rem;
  }
  .page b {
    font-size: 1.375rem;
    font-weight: var(--weight-bold);
    margin-bottom: 4px;
  }
  .page i {
    display: block;
    height: 9px;
    border-radius: 5px;
    background: var(--color-surface-sunken);
    width: 92%;
  }
  .page i.short {
    width: 60%;
  }
  .pop {
    position: absolute;
    right: 0;
    top: 4px;
    width: min(240px, 100%);
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 0.875rem;
    border-radius: var(--radius-lg);
    background: var(--color-surface);
    box-shadow:
      0 0 0 1px var(--color-hairline),
      var(--shadow-lg);
    animation-name: pop;
  }
  .pop-h {
    font-size: var(--text-xs);
    color: var(--color-text-subtle);
    margin-bottom: 4px;
  }
  .pop b {
    font-weight: var(--weight-medium);
  }
  .btn {
    display: grid;
    margin-top: 10px;
    min-height: 36px;
    border-radius: var(--radius-pill);
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    font-size: 0.8125rem;
    font-weight: var(--weight-medium);
    animation-name: btn;
  }
  .btn > span {
    grid-area: 1 / 1;
    place-self: center;
  }
  .s1 {
    animation-name: s1;
  }
  .s2 {
    animation-name: s2;
  }
  .s3 {
    animation-name: s3;
  }
  @keyframes press {
    0%,
    12% {
      transform: none;
      box-shadow: none;
    }
    15% {
      transform: scale(0.88);
    }
    18%,
    100% {
      transform: none;
      box-shadow: 0 0 0 3px var(--color-marker-soft);
    }
  }
  @keyframes pop {
    0%,
    18% {
      opacity: 0;
      transform: translateY(-6px);
      visibility: hidden;
    }
    26%,
    100% {
      opacity: 1;
      transform: none;
      visibility: visible;
    }
  }
  /* Explicit ink frames so the button doesn't drift towards yellow early. */
  @keyframes btn {
    0%,
    44% {
      transform: none;
      background: var(--color-inverse);
      color: var(--color-text-inverse);
    }
    47% {
      transform: scale(0.96);
    }
    50%,
    66% {
      transform: none;
      background: var(--color-inverse);
      color: var(--color-text-inverse);
    }
    70%,
    100% {
      background: var(--color-marker);
      color: var(--color-text-on-marker);
    }
  }
  @keyframes s1 {
    0%,
    47% {
      opacity: 1;
    }
    49%,
    100% {
      opacity: 0;
    }
  }
  @keyframes s2 {
    0%,
    48% {
      opacity: 0;
    }
    50%,
    66% {
      opacity: 1;
    }
    68%,
    100% {
      opacity: 0;
    }
  }
  @keyframes s3 {
    0%,
    67% {
      opacity: 0;
    }
    70%,
    100% {
      opacity: 1;
    }
  }
</style>
