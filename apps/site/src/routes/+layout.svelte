<script lang="ts">
  import "@readmepls/design/fonts.css";
  import "@readmepls/design/tokens.css";
  import "@readmepls/design/marker.css";
  import "@readmepls/design/scrollbar.css";
  import "../app.css";
  import Nav from "$lib/components/Nav.svelte";
  import Footer from "$lib/components/Footer.svelte";

  let { children } = $props();
</script>

<Nav />
{@render children()}
<Footer />
