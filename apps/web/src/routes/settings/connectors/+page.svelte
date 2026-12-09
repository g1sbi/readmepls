<script lang="ts">
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import { listConnectors } from "@readmepls/core";
  import { resolve } from "$app/paths";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { Card } from "$lib/components/ui/card";
  import { cn } from "$lib/utils.js";
  import { ArrowLeft } from "@lucide/svelte";

  const connectors = listConnectors().map((c) => ({
    type: c.type,
    stub: c.stub,
  }));
</script>

<svelte:head><title>Connectors · Settings</title></svelte:head>

<section class="mx-auto max-w-2xl px-4 py-6 md:px-6">
  <Button variant="ghost" size="sm" href={resolve("/settings")}
    ><ArrowLeft aria-hidden="true" />Settings</Button
  >
  <PageHeader title="Connectors" />
  <p class="text-muted-foreground mb-5">
    Send your clean articles where they belong.
  </p>

  <ul class="flex flex-col gap-3">
    {#each connectors as c (c.type)}
      <li>
        <Card
          class={cn(
            "flex-row items-center justify-between",
            c.stub && "opacity-60",
          )}
        >
          <span class="capitalize">{c.type}</span>
          {#if c.stub}
            <Badge variant="secondary">Coming soon</Badge>
          {:else}
            <Button
              variant="link"
              class="min-h-11"
              href={resolve("/api/export?scope=library")}>Export library</Button
            >
          {/if}
        </Card>
      </li>
    {/each}
  </ul>
</section>
