<script lang="ts">
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { browserPb } from "$lib/pb.js";
  import { signOut } from "$lib/auth/sign-out.js";
  import ReadingStats from "$lib/components/profile/ReadingStats.svelte";
  import PageHeader from "$lib/components/shell/PageHeader.svelte";
  import ConfirmAction from "$lib/components/ConfirmAction.svelte";
  import { Button } from "$lib/components/ui/button";
  import { Input } from "$lib/components/ui/input";
  import { Label } from "$lib/components/ui/label";

  const pb = browserPb();

  const email = $derived(String($page.data.email ?? ""));
  const memberSince = $derived(
    typeof $page.data.memberSince === "string" ? $page.data.memberSince : "",
  );
  const tier = $derived($page.data.tier === "pro" ? "pro" : "standard");
  const selfHosted = $derived(Boolean($page.data.selfHosted));

  let confirming = $state(false);
  let typed = $state("");
  let deleteError = $state("");

  function closeDelete() {
    confirming = false;
    typed = "";
  }

  async function deleteAccount() {
    deleteError = "";
    const fallback = "Couldn't delete your account. Try again.";
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (res.status === 204) {
        pb.authStore.clear();
        await goto(resolve("/login"));
        return;
      }
      const body = (await res.json().catch(() => null)) as {
        error?: unknown;
      } | null;
      deleteError = typeof body?.error === "string" ? body.error : fallback;
    } catch {
      deleteError = fallback;
    }
    closeDelete();
  }
</script>

<svelte:head><title>Profile</title></svelte:head>

<div class="mx-auto flex w-full max-w-xl flex-col gap-8">
  <PageHeader title="Profile" />

  <section class="flex flex-col gap-1" aria-label="You">
    <p class="m-0 break-all">{email}</p>
    {#if memberSince}
      <p class="m-0 text-sm text-muted-foreground">
        Member since {memberSince}
      </p>
    {/if}
  </section>

  <ReadingStats />

  <Button variant="outline" class="self-start" href={resolve("/highlights")}
    >Your highlights</Button
  >

  <section class="flex flex-col gap-3" aria-labelledby="profile-plan">
    <h2 id="profile-plan" class="text-lg font-semibold">Plan</h2>
    <p class="m-0">{tier === "pro" ? "Pro" : "Standard"}</p>
    {#if selfHosted}
      <p class="m-0 text-sm text-muted-foreground">
        Plan set by this instance's operator.
      </p>
    {:else if tier === "standard"}
      <p class="m-0 text-sm text-muted-foreground">
        Pro adds automatic tags and summaries.
      </p>
    {/if}
  </section>

  <section class="flex flex-col gap-3" aria-labelledby="profile-account">
    <h2 id="profile-account" class="text-lg font-semibold">Account</h2>
    <div class="flex flex-col items-start gap-1">
      <Button
        variant="outline"
        href={resolve("/api/export?scope=library")}
        data-sveltekit-reload>Export your library</Button
      >
      <p class="m-0 text-sm text-muted-foreground">
        Markdown files with your highlights
      </p>
    </div>
    <div>
      <Button
        type="button"
        variant="outline"
        onclick={() => signOut(pb, () => goto(resolve("/login")))}
        >Sign out</Button
      >
    </div>
    <div>
      <Button
        type="button"
        variant="destructive"
        onclick={() => (confirming = true)}>Delete account</Button
      >
    </div>
    {#if deleteError}
      <p role="alert" class="m-0 text-sm text-destructive">{deleteError}</p>
    {/if}
  </section>
</div>

<ConfirmAction
  open={confirming}
  title="Delete your account?"
  message="This permanently deletes your library, highlights, tags and collections. Export first if you want a copy."
  confirmLabel="Delete account"
  confirmDisabled={typed !== "DELETE"}
  onConfirm={deleteAccount}
  onCancel={closeDelete}
>
  <div class="flex flex-col gap-2">
    <Label for="delete-confirm">Type DELETE to confirm</Label>
    <Input id="delete-confirm" bind:value={typed} autocomplete="off" />
  </div>
</ConfirmAction>
