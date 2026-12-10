<script lang="ts">
  import Wordmark from "$lib/components/Wordmark.svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { browserPb } from "$lib/pb.js";
  import { validateCredentials } from "$lib/auth/validate.js";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";
  import { Label } from "$lib/components/ui/label";
  import { Card } from "$lib/components/ui/card";
  import { page } from "$app/stores";
  import { untrack } from "svelte";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const pb = browserPb();
  let email = $state("");
  let password = $state("");
  // Share-card visitors arrive via /login?mode=signup. A locked instance has
  // no sign-up, so it always starts in sign-in. Read once: after that the
  // toggle owns the mode.
  let mode = $state<"signin" | "signup">(
    untrack(() =>
      $page.url.searchParams.get("mode") === "signup" && !data.locked
        ? "signup"
        : "signin",
    ),
  );
  let err = $state("");

  async function submit() {
    err = validateCredentials(email, password) ?? "";
    if (err) return;
    try {
      if (mode === "signup") {
        await pb.collection("users").create({
          email,
          password,
          passwordConfirm: password,
        });
        await pb.collection("users").authWithPassword(email, password);
        if (!data.selfHosted) {
          // SaaS: send the confirmation email and gate the user at /verify.
          try {
            await pb.collection("users").requestVerification(email);
          } catch {
            // account exists + user is authed; the /verify page handles resend if the email didn't send
          }
          await goto(resolve("/verify"));
          return;
        }
        await goto(resolve("/"), { invalidateAll: true });
        return;
      }
      await pb.collection("users").authWithPassword(email, password);
      await goto(resolve("/"), { invalidateAll: true });
    } catch {
      err =
        mode === "signup"
          ? "Could not create account."
          : "Invalid email or password.";
    }
  }
</script>

<main class="bg-background grid min-h-dvh place-items-center p-4 sm:p-6">
  <Card class="w-full max-w-sm gap-6 p-6 sm:p-8">
    <div>
      <h1 class="text-2xl font-medium tracking-tight">
        <Wordmark accentClass="text-primary" />
      </h1>
      <p class="text-muted-foreground mt-1">Save any link. Actually read it.</p>
    </div>
    <form
      class="flex flex-col gap-4"
      onsubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div class="flex flex-col gap-2">
        <Label for="login-email">Email</Label>
        <Input
          id="login-email"
          bind:value={email}
          type="email"
          autocomplete="email"
        />
      </div>
      <div class="flex flex-col gap-2">
        <Label for="login-password">Password</Label>
        <Input
          id="login-password"
          bind:value={password}
          type="password"
          autocomplete={mode === "signin" ? "current-password" : "new-password"}
        />
      </div>
      <Button type="submit" class="min-h-11">
        {mode === "signin" ? "Sign in" : "Create account"}
      </Button>
      {#if err}<p role="alert" class="text-destructive text-sm">{err}</p>{/if}
    </form>
    {#if !data.locked}
      <Button
        variant="ghost"
        class="min-h-11"
        type="button"
        onclick={() => (mode = mode === "signin" ? "signup" : "signin")}
      >
        {mode === "signin"
          ? "Need an account? Sign up"
          : "Have an account? Sign in"}
      </Button>
    {:else}
      <p class="text-muted-foreground text-center text-sm">
        This instance is locked to one account.
      </p>
    {/if}
  </Card>
</main>
