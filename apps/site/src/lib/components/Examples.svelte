<script lang="ts">
  import type { Component } from "svelte";
  import { EXAMPLES, type ExampleId } from "$lib/site";
  import { reveal } from "$lib/actions/reveal";
  import TagsDemo from "./demo/TagsDemo.svelte";
  import SearchDemo from "./demo/SearchDemo.svelte";
  import ExtensionDemo from "./demo/ExtensionDemo.svelte";

  const DEMOS: Record<ExampleId, Component> = {
    tags: TagsDemo,
    search: SearchDemo,
    extension: ExtensionDemo,
  };
</script>

<section class="examples">
  {#each EXAMPLES as example, i (example.id)}
    {@const Demo = DEMOS[example.id]}
    <div class="ex" class:ex-flip={i % 2 === 1}>
      <div class="ex-text" use:reveal>
        <h3>{example.title}</h3>
        <p>{example.body}</p>
        {#if example.link}
          <a class="ex-link" href={example.link.href} rel="external"
            >{example.link.label}</a
          >
        {/if}
      </div>
      <div class="ex-demo"><Demo /></div>
    </div>
  {/each}
</section>

<style>
  .examples {
    max-width: 980px;
    margin: 0 auto;
    padding: 3.5rem 1rem 0;
  }
  .ex {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.25rem;
    align-items: center;
    padding: 2.5rem 0;
    border-top: 1px solid var(--color-hairline);
  }
  .ex:first-child {
    border-top: 0;
  }
  .ex-demo {
    min-width: 0;
  }
  h3 {
    font-size: clamp(1.5rem, 4vw, 1.75rem);
    letter-spacing: -0.02em;
    line-height: 1.1;
    font-weight: var(--weight-bold);
    margin: 0 0 0.625rem;
  }
  p {
    color: var(--color-text-muted);
    font-size: 1.0625rem;
    max-width: 36ch;
  }
  .ex-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 0.375rem;
    color: var(--color-text);
    font-weight: var(--weight-medium);
    text-underline-offset: 4px;
  }
  @media (min-width: 48rem) {
    .examples {
      padding: 3.5rem 1.75rem 0;
    }
    .ex {
      grid-template-columns: 1fr 1.5fr;
      gap: 2.5rem;
    }
    .ex-flip {
      grid-template-columns: 1.5fr 1fr;
    }
    .ex-flip .ex-text {
      order: 2;
    }
  }
</style>
