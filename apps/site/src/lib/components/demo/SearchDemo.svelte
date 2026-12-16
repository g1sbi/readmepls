<script lang="ts">
  import DemoPlayer from "./DemoPlayer.svelte";
</script>

<DemoPlayer
  class="search"
  label="Searching for how do liquids flow finds the Navier–Stokes article, which never uses those words."
>
  {#snippet bar()}
    <span class="box"
      >⌕ <span class="typed">how do liquids flow</span><span class="demo-caret"
      ></span></span
    >
  {/snippet}
  <div class="demo-stage">
    <div class="demo-card result">
      <b>Navier–Stokes equations</b><span class="demo-meta"
        >en.wikipedia.org</span
      >
      <p>
        The Navier–Stokes equations <span class="hl"
          >describe the motion of viscous fluids.</span
        > This system of partial differential equations was named after Claude-Louis
        Navier and George Gabriel Stokes…
      </p>
      <span class="demo-chip why">similar meaning</span>
    </div>
  </div>
</DemoPlayer>

<style>
  :global(.demo.search) :global(.demo-bar) {
    border-bottom: 0;
    padding: 0;
  }
  .box {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0.625rem 0.875rem;
    border-radius: var(--radius-pill);
    box-shadow: inset 0 0 0 1px var(--color-hairline);
    background: var(--color-surface);
    color: var(--color-text);
    font-size: var(--text-sm);
  }
  .typed {
    display: inline-block;
    white-space: nowrap;
    overflow: hidden;
    animation-name: type;
    animation-timing-function: steps(19);
  }
  .result {
    padding: 0.875rem 1rem;
    animation-name: result;
  }
  p {
    margin: 6px 0 8px;
    font-size: var(--text-sm);
    line-height: 1.6;
    color: var(--color-text-muted);
  }
  .hl {
    color: var(--color-text);
    background: linear-gradient(
        var(--color-marker-soft),
        var(--color-marker-soft)
      )
      no-repeat 0 0 / 0% 100%;
    animation-name: swipe;
  }
  .why {
    align-self: flex-start;
    animation-name: why;
  }
  @keyframes type {
    0%,
    8% {
      max-width: 0;
    }
    40%,
    100% {
      max-width: 20ch;
    }
  }
  @keyframes result {
    0%,
    46% {
      opacity: 0;
      transform: translateY(8px);
    }
    54%,
    100% {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes swipe {
    0%,
    58% {
      background-size: 0% 100%;
    }
    72%,
    100% {
      background-size: 100% 100%;
    }
  }
  @keyframes why {
    0%,
    74% {
      opacity: 0;
    }
    82%,
    100% {
      opacity: 1;
    }
  }
</style>
