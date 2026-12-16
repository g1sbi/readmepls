<script lang="ts">
  import Layout from "../+layout.svelte";
  import PrefsProbe from "./PrefsProbe.svelte";
  import type { LayoutData } from "../$types";

  let { data }: { data: LayoutData } = $props();
</script>

<Layout {data}><PrefsProbe /></Layout>
