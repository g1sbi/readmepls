<script lang="ts">
  import DemoPlayer from "./DemoPlayer.svelte";
  import { CC_BY_SA_URL, WIKI_ARTICLE_URL } from "$lib/site";
</script>

<!-- A drawing of the reader, not the live app. Text: Wikipedia, CC BY-SA 4.0. -->
<div class="hero-demo">
  <DemoPlayer
    label="readmepls in action: an article opens from the library, scrolls, and a sentence gets highlighted with a note."
  >
    {#snippet bar()}
      <span class="back">‹ Library</span>
    {/snippet}
    <div class="stage">
      <div class="lib">
        <div class="row hit">
          <b>Navier–Stokes equations</b><span>en.wikipedia.org</span>
        </div>
        <div class="row">
          <b>How to sharpen a kitchen knife</b><span>youtube.com · 14 min</span>
        </div>
        <div class="row">
          <b>Notes on slow software</b><span>x.com · thread · 3 min</span>
        </div>
      </div>
      <div class="reader">
        <div class="scroll">
          <div class="meta">en.wikipedia.org</div>
          <h4>Navier–Stokes equations</h4>
          <p>
            The Navier–Stokes equations describe the motion of viscous fluids.
            This system of partial differential equations was named after
            Claude-Louis Navier and George Gabriel Stokes, who developed them
            over a few decades of progressive work, from 1822 (Navier) to
            1842–1850 (Stokes). Siméon Denis Poisson independently achieved the
            same results.
          </p>
          <p>
            <span class="hl-wrap"
              ><span class="tools"
                ><span>Highlight</span><span class="note-btn">Note</span></span
              ><span class="hl"
                >The Navier–Stokes equations mathematically express momentum
                balance for Newtonian fluids and make use of the conservation of
                mass.</span
              ></span
            > They are sometimes accompanied by an equation of state relating pressure,
            temperature and density.
          </p>
          <div class="note">
            <span class="typed">Revisit before the fluids exam.</span><span
              class="demo-caret"
            ></span>
          </div>
          <p>
            The Navier–Stokes equations are of great scientific and engineering
            interest because they may be used to model a wide variety of
            scenarios. In their full or simplified forms, they can assist in the
            design of aircraft and cars, the study of blood flow, the design of
            power stations, the analysis of pollution, and many other problems.
          </p>
        </div>
      </div>
    </div>
  </DemoPlayer>
  <p class="demo-credit">
    Text from <a href={WIKI_ARTICLE_URL} rel="external">Wikipedia</a>,
    <a href={CC_BY_SA_URL} rel="external license">CC BY-SA 4.0</a>
  </p>
</div>

<style>
  .hero-demo {
    max-width: 820px;
    margin: 0 auto;
    width: 100%;
  }
  .back {
    animation-name: reader-in;
  }
  .stage {
    position: relative;
    height: 300px;
    overflow: hidden;
    -webkit-mask-image: linear-gradient(black 80%, transparent);
    mask-image: linear-gradient(black 80%, transparent);
  }
  .lib,
  .reader {
    position: absolute;
    inset: 0;
    padding: 1.25rem 0;
  }
  .lib {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    animation-name: lib-out;
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 0.875rem 1rem;
    border-radius: var(--radius-md);
    box-shadow: 0 0 0 1px var(--color-hairline);
  }
  .row b {
    font-weight: var(--weight-medium);
  }
  .row span {
    font-size: var(--text-xs);
    color: var(--color-text-subtle);
  }
  .hit {
    animation-name: press;
  }
  .reader {
    animation-name: reader-in;
  }
  .scroll {
    animation-name: scroll;
  }
  .meta {
    color: var(--color-text-subtle);
    font-size: var(--text-xs);
    margin-bottom: 0.5rem;
  }
  h4 {
    margin: 0 0 0.75rem;
    font-size: 1.625rem;
    line-height: var(--leading-tight);
    letter-spacing: var(--tracking-tight);
  }
  p {
    margin: 0 0 0.75rem;
    font-size: 0.9375rem;
    line-height: 1.7;
    max-width: 62ch;
  }
  .hl-wrap {
    position: relative;
  }
  .hl {
    background: linear-gradient(
        var(--color-marker-soft),
        var(--color-marker-soft)
      )
      no-repeat 0 0 / 0% 100%;
    animation-name: swipe;
  }
  .tools {
    position: absolute;
    left: 0;
    bottom: calc(100% + 6px);
    display: flex;
    gap: 2px;
    padding: 4px;
    border-radius: var(--radius-pill);
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    font-size: var(--text-xs);
    white-space: nowrap;
    animation-name: tools;
  }
  .tools span {
    padding: 3px 10px;
    border-radius: var(--radius-pill);
  }
  .note-btn {
    animation-name: note-press;
  }
  .note {
    max-width: 62ch;
    border-left: 3px solid var(--color-marker);
    padding: 0 0.75rem;
    margin: 0 0 0.75rem;
    font-size: var(--text-sm);
    color: var(--color-text-muted);
    overflow: hidden;
    animation-name: note;
  }
  .typed {
    display: inline-block;
    vertical-align: bottom;
    white-space: nowrap;
    overflow: hidden;
    animation-name: type;
    animation-timing-function: steps(31);
  }
  .demo-credit {
    max-width: none;
    margin-top: 0.375rem;
    text-align: right;
    font-size: 0.6875rem;
    color: var(--color-text-subtle);
  }
  .demo-credit a {
    text-underline-offset: 2px;
  }
  @media (max-width: 40rem) {
    /* Text wraps more on phones; keep the note above the bottom fade. */
    .stage {
      height: 420px;
    }
    h4 {
      font-size: 1.3125rem;
    }
    p {
      font-size: var(--text-sm);
    }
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
  @keyframes lib-out {
    0%,
    14% {
      opacity: 1;
      transform: none;
    }
    20%,
    100% {
      opacity: 0;
      transform: translateX(-24px);
    }
  }
  @keyframes reader-in {
    0%,
    15% {
      opacity: 0;
      transform: translateX(24px);
    }
    22%,
    100% {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes scroll {
    0%,
    26% {
      transform: none;
    }
    40%,
    100% {
      transform: translateY(-96px);
    }
  }
  @keyframes swipe {
    0%,
    42% {
      background-size: 0% 100%;
    }
    52%,
    100% {
      background-size: 100% 100%;
    }
  }
  @keyframes tools {
    0%,
    52% {
      opacity: 0;
      transform: translateY(4px);
    }
    56%,
    64% {
      opacity: 1;
      transform: none;
    }
    68%,
    100% {
      opacity: 0;
      transform: translateY(4px);
    }
  }
  @keyframes note-press {
    0%,
    59% {
      background: transparent;
    }
    62%,
    100% {
      background: var(--color-marker-soft);
    }
  }
  @keyframes note {
    0%,
    66% {
      max-height: 0;
      opacity: 0;
      padding-top: 0;
      padding-bottom: 0;
    }
    72%,
    100% {
      max-height: 60px;
      opacity: 1;
      padding-top: 6px;
      padding-bottom: 6px;
    }
  }
  @keyframes type {
    0%,
    73% {
      max-width: 0;
    }
    96%,
    100% {
      max-width: 30ch;
    }
  }
</style>
