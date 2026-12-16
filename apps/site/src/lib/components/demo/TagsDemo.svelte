<script lang="ts">
  import DemoPlayer from "./DemoPlayer.svelte";
</script>

<DemoPlayer
  label="A saved article gets the tag physics and is added to the Fluid dynamics collection."
>
  {#snippet bar()}<span>Library</span>{/snippet}
  <div class="demo-stage">
    <div class="demo-card row hit">
      <b>Navier–Stokes equations</b><span class="demo-meta"
        >en.wikipedia.org</span
      >
      <span class="chips"
        ><span class="demo-chip chip-tag">physics</span><span
          class="demo-chip chip-col">▤ Fluid dynamics</span
        ><span class="input"
          ><span class="typed">physics</span><span class="demo-caret"
          ></span></span
        ></span
      >
      <span class="menu"
        ><span class="menu-h">Add to collection</span><span class="opt pick"
          >Fluid dynamics</span
        ><span class="opt">Weekend reads</span></span
      >
    </div>
    <div class="demo-card row">
      <b>How to sharpen a kitchen knife</b><span class="demo-meta"
        >youtube.com</span
      >
      <span class="chips"><span class="demo-chip">cooking</span></span>
    </div>
  </div>
</DemoPlayer>

<style>
  .row {
    margin-bottom: 0.5rem;
  }
  .hit {
    z-index: 1;
    animation-name: press;
  }
  .chips {
    display: flex;
    align-items: center;
    min-height: 22px;
  }
  .chips > :global(*) {
    margin-right: 6px;
  }
  .input {
    display: inline-flex;
    align-items: center;
    font-size: var(--text-xs);
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    box-shadow: inset 0 0 0 1px var(--color-text);
    overflow: hidden;
    animation-name: input;
  }
  .typed {
    display: inline-block;
    white-space: nowrap;
    overflow: hidden;
    animation-name: type;
    animation-timing-function: steps(7);
  }
  .chip-tag {
    background: var(--color-marker);
    color: var(--color-text-on-marker);
    box-shadow: none;
    overflow: hidden;
    animation-name: chip;
  }
  .chip-col {
    overflow: hidden;
    animation-name: col;
  }
  .menu {
    position: absolute;
    right: 0.875rem;
    top: 0.625rem;
    display: flex;
    flex-direction: column;
    min-width: 170px;
    padding: 6px;
    border-radius: var(--radius-md);
    background: var(--color-surface);
    box-shadow:
      0 0 0 1px var(--color-hairline),
      var(--shadow-lg);
    font-size: 0.8125rem;
    animation-name: menu;
  }
  .menu-h {
    font-size: 0.6875rem;
    color: var(--color-text-subtle);
    padding: 4px 8px;
  }
  .opt {
    padding: 6px 8px;
    border-radius: var(--radius-xs);
  }
  .pick {
    animation-name: pick;
  }
  @keyframes press {
    0%,
    8% {
      background: transparent;
    }
    12%,
    100% {
      background: var(--color-surface-sunken);
    }
  }
  @keyframes input {
    0%,
    14% {
      opacity: 0;
      max-width: 0;
      padding: 0;
      margin-right: 0;
    }
    18%,
    40% {
      opacity: 1;
      max-width: 120px;
      padding: 2px 10px;
    }
    42%,
    100% {
      opacity: 0;
      max-width: 0;
      padding: 0;
      margin-right: 0;
    }
  }
  @keyframes type {
    0%,
    18% {
      max-width: 0;
    }
    36%,
    100% {
      max-width: 9ch;
    }
  }
  @keyframes chip {
    0%,
    41% {
      opacity: 0;
      transform: scale(0.6);
      max-width: 0;
      padding: 0;
      margin-right: 0;
    }
    46%,
    100% {
      opacity: 1;
      transform: none;
      max-width: 120px;
      padding: 2px 10px;
    }
  }
  @keyframes menu {
    0%,
    52% {
      opacity: 0;
      transform: translateY(-4px);
      visibility: hidden;
    }
    56%,
    70% {
      opacity: 1;
      transform: none;
      visibility: visible;
    }
    74%,
    100% {
      opacity: 0;
      transform: translateY(-4px);
      visibility: hidden;
    }
  }
  @keyframes pick {
    0%,
    62% {
      background: transparent;
    }
    65%,
    100% {
      background: var(--color-marker-soft);
    }
  }
  @keyframes col {
    0%,
    74% {
      opacity: 0;
      transform: scale(0.6);
      max-width: 0;
      padding: 0;
      margin-right: 0;
    }
    80%,
    100% {
      opacity: 1;
      transform: none;
      max-width: 160px;
      padding: 2px 10px;
    }
  }
</style>
