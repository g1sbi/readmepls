<script lang="ts">
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { browserPb } from "$lib/pb.js";
  import { Button } from "$lib/components/ui/button";
  import { Card } from "$lib/components/ui/card";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const pb = browserPb();
  // idle -> initial "check your email"; confirming/verified/error drive the token path.
  let status = $state<"idle" | "confirming" | "verified" | "sent" | "error">(
    "idle",
  );
  let msg = $state("");

  onMount(async () => {
    if (!data.token) return;
    status = "confirming";
    try {
      await pb.collection("users").confirmVerification(data.token);
      status = "verified";
      if (pb.authStore.isValid) {
        try {
          await pb.collection("users").authRefresh();
        } catch {
          // stale session is harmless; fall through to home, guard re-checks.
        }
        await goto(resolve("/"), { invalidateAll: true });
      }
    } catch {
      status = "error";
      msg = "That link is invalid or has expired.";
    }
  });

  async function resend() {
    // PocketBase's AuthModel is untyped ({ [key: string]: any } | null); `email` is
    // a known field on the users auth record, so the cast is safe here.
    const email = pb.authStore.model?.email as string | undefined;
    if (!email) {
      await goto(resolve("/login"));
      return;
    }
    try {
      await pb.collection("users").requestVerification(email);
      status = "sent";
      msg = "";
    } catch {
      status = "error";
      msg = "Couldn't send right now. Try again in a moment.";
    }
  }

  function logout() {
    pb.authStore.clear();
    goto(resolve("/login"));
  }
</script>

<main class="bg-background grid min-h-dvh place-items-center p-4 sm:p-6">
  <Card class="w-full max-w-sm gap-4 p-6 sm:p-8">
    <h1 class="text-2xl font-medium tracking-tight">
      {#if status === "confirming"}Verifying your email…{:else if status === "verified"}Email
        verified{:else}Check your email{/if}
    </h1>

    {#if status === "verified"}
      <Button
        variant="link"
        class="min-h-11 self-start px-0"
        href={resolve("/login")}>Sign in to continue</Button
      >
    {:else if status !== "confirming"}
      <p>
        We sent a verification link to your inbox. Click it to start reading.
      </p>
      {#if status === "sent"}<p
          class="text-muted-foreground text-sm"
          role="status"
        >
          Sent. Check again.
        </p>{/if}
      {#if status === "error"}<p class="text-destructive text-sm" role="alert">
          {msg}
        </p>{/if}
      <div class="flex flex-col items-start gap-2">
        <Button class="min-h-11" onclick={resend}>Resend email</Button>
        <Button variant="ghost" class="min-h-11" type="button" onclick={logout}
          >Log out</Button
        >
      </div>
    {/if}
  </Card>
</main>
