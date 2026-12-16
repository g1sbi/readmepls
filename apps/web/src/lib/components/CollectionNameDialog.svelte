<!-- Name a collection: creating one, or renaming it. The caller saves and
     returns the message to show when the name is refused, or null. -->
<script lang="ts">
  import * as Dialog from "$lib/components/ui/dialog/index.js";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { Label } from "$lib/components/ui/label/index.js";

  let {
    open,
    title,
    submitLabel,
    initial = "",
    onSubmit,
    onClose,
  }: {
    open: boolean;
    title: string;
    submitLabel: string;
    initial?: string;
    onSubmit: (name: string) => Promise<string | null>;
    onClose: () => void;
  } = $props();

  const uid = $props.id();
  let name = $state("");
  let error = $state("");
  let busy = $state(false);

  // Each opening starts over from the current name.
  $effect(() => {
    if (!open) return;
    name = initial;
    error = "";
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    try {
      const refused = await onSubmit(name);
      if (refused) error = refused;
      else onClose();
    } finally {
      busy = false;
    }
  }
</script>

<Dialog.Root {open} onOpenChange={(next) => !next && onClose()}>
  <Dialog.Content class="sm:max-w-sm">
    <Dialog.Header>
      <Dialog.Title>{title}</Dialog.Title>
    </Dialog.Header>
    <form class="flex flex-col gap-3" onsubmit={submit}>
      <div class="flex flex-col gap-1.5">
        <Label for="{uid}-name">Name</Label>
        <Input
          id="{uid}-name"
          bind:value={name}
          autocomplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${uid}-error` : undefined}
          oninput={() => (error = "")}
        />
        {#if error}
          <p id="{uid}-error" role="alert" class="text-destructive text-sm">
            {error}
          </p>
        {/if}
      </div>
      <Button type="submit" class="min-h-11 self-end" disabled={busy}
        >{submitLabel}</Button
      >
    </form>
  </Dialog.Content>
</Dialog.Root>
