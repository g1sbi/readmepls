<!-- Pitch dialog for the published Chrome extension. Composes the shadcn-svelte
     dialog primitive (CLAUDE.md: no direct bits-ui imports). Single surface: no
     footer bar, no separator — just a focal mark, one readable line, one CTA.
     The X in the corner (Dialog.Content default) is the only dismiss control. -->
<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button";
  import { Puzzle } from "@lucide/svelte";

  const STORE_URL =
    "https://chromewebstore.google.com/detail/cjnlkadkjleamnkjehbnblnblcappaje";

  let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="p-6 sm:max-w-sm">
    <!-- Title kept for accessibility (Dialog requires one) but not shown. -->
    <Dialog.Header class="sr-only">
      <Dialog.Title>Get the readmepls extension</Dialog.Title>
    </Dialog.Header>
    <div class="flex flex-col items-center gap-4 pt-2 text-center">
      <span
        class="bg-accent text-accent-foreground inline-flex size-12 items-center justify-center rounded-full"
      >
        <Puzzle class="size-6" aria-hidden="true" />
      </span>
      <Dialog.Description class="text-foreground text-base leading-relaxed">
        Save any page to your library in one click, no need to open the app.
      </Dialog.Description>
      <Button href={STORE_URL} target="_blank" rel="noopener" class="min-h-11">
        Get the Chrome extension
      </Button>
      <!-- A tab opened before the install can't see the extension. -->
      <p class="text-muted-foreground text-sm">
        Just installed it?
        <Button variant="link" size="inline" onclick={() => location.reload()}
          >Reload this page</Button
        >
      </p>
    </div>
  </Dialog.Content>
</Dialog.Root>
