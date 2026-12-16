<script lang="ts">
  import { resolve } from "$app/paths";
  import { ScrollArea } from "$lib/components/ui/scroll-area";
  import { CircleUser, Settings } from "@lucide/svelte";
  import BottomSheet from "$lib/components/ui/BottomSheet.svelte";
  import { activeKey, activeCollectionSlug } from "$lib/shell/nav.js";
  import type { CollectionSummary } from "$lib/collections/types.js";
  import NewCollection from "./NewCollection.svelte";
  import SidebarCollections from "./SidebarCollections.svelte";
  import { sidebarRow } from "./sidebar-row.js";
  import { closeOnLink } from "$lib/shell/close-on-link.js";
  import NavRows from "./NavRows.svelte";

  let {
    open,
    onClose,
    pathname,
    collections,
    onCreated,
    withNav = false,
    title = "More",
  }: {
    open: boolean;
    onClose: () => void;
    pathname: string;
    collections: CollectionSummary[];
    onCreated: () => void;
    /** Lead with Home and Library, for surfaces that have no tab bar. */
    withNav?: boolean;
    title?: string;
  } = $props();

  const active = $derived(activeKey(pathname));
  const activeSlug = $derived(activeCollectionSlug(pathname));
  let collectionsHeadingId = $state("");

  const onLinkClick = $derived(closeOnLink(onClose));
</script>

<BottomSheet {open} {onClose} {title}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div onclick={onLinkClick}>
    {#if withNav}
      <div data-nav-group class="mb-2 border-b border-hairline pb-2">
        <NavRows {pathname} />
      </div>
    {/if}
    <a
      href={resolve("/profile")}
      aria-current={active === "profile" ? "page" : undefined}
      class={sidebarRow(active === "profile")}
    >
      <CircleUser class="size-4 shrink-0" aria-hidden="true" />
      Profile
    </a>
    <a
      href={resolve("/settings")}
      aria-current={active === "settings" ? "page" : undefined}
      class={sidebarRow(active === "settings")}
    >
      <Settings class="size-4 shrink-0" aria-hidden="true" />
      Settings
    </a>

    <NewCollection bind:headingId={collectionsHeadingId} {onCreated} />

    <ScrollArea data-more-scroll viewportClass="max-h-[50dvh]">
      <SidebarCollections
        {collections}
        {activeSlug}
        labelledby={collectionsHeadingId}
      />
    </ScrollArea>
  </div>
</BottomSheet>
