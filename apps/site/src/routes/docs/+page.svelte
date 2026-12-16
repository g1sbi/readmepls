<script lang="ts">
  import type { PageData } from "./$types";
  import CodeBlock from "$lib/components/CodeBlock.svelte";
  import DocPage from "$lib/components/DocPage.svelte";
  import { GITHUB_URL, EXTENSION_URL } from "$lib/site";

  let { data }: { data: PageData } = $props();
</script>

<svelte:head>
  <title>readmepls · self-hosting</title>
</svelte:head>

<DocPage>
  <h1>Self-hosting</h1>
  <p class="lede">
    Run your own copy on your own box. No clone needed: grab two files, fill in
    a few secrets, and you're reading.
  </p>

  <section>
    <h2>1. Prerequisites</h2>
    <p>Docker and Docker Compose. That's it.</p>
  </section>

  <section>
    <h2>2. Copy compose.yml</h2>
    <p>Save this as <code>compose.yml</code> in a new directory:</p>
    <CodeBlock code={data.compose} />
  </section>

  <section>
    <h2>3. Copy .env.example to .env</h2>
    <p>
      Save this as <code>.env</code> next to it, then fill in the PocketBase admin/worker
      passwords.
    </p>
    <CodeBlock code={data.envExample} />
  </section>

  <section>
    <h2>4. Pull and run</h2>
    <CodeBlock code={"docker compose pull\ndocker compose up -d"} />
    <p>
      Open <code>http://localhost:3000</code> (or whatever <code>WEB_PORT</code>
      you set).
    </p>
  </section>

  <section>
    <h2>5. Updating</h2>
    <p>Same command as above. It pulls the latest images and restarts:</p>
    <CodeBlock code={"docker compose pull\ndocker compose up -d"} />
  </section>

  <section>
    <h2>6. Data</h2>
    <p>
      Everything lives in the <code>pb_data</code> Docker volume. Back that up, back
      up everything that matters.
    </p>
  </section>

  <section id="api-key">
    <h2>7. AI features: on or off</h2>
    <p>
      Self-hosting has no tiers, no plans, no subscriptions; that's a
      hosted-SaaS thing. The reader is fully functional with nothing set. Add an <code
        >ANTHROPIC_API_KEY</code
      >
      to <code>.env</code> and AI features (auto-tagging and friends) switch on for
      everyone using your instance. One switch, not a choice between plans.
    </p>
  </section>

  <section>
    <h2>8. Browser extension</h2>
    <p>
      Save the page you're on to your library in one click with the readmepls
      extension: <a href={EXTENSION_URL} rel="external"
        >get it on the Chrome Web Store</a
      >. Point it at your instance from its options screen.
    </p>
    <p>
      For it to reach a self-hosted instance, add its origin to
      <code>EXTENSION_ORIGINS</code> in your <code>.env</code> (comma-separated),
      then restart:
    </p>
    <CodeBlock
      code="EXTENSION_ORIGINS=chrome-extension://cjnlkadkjleamnkjehbnblnblcappaje"
    />
  </section>

  <p class="more">
    Questions or something looks off? Open an issue on
    <a href={GITHUB_URL} rel="external">GitHub</a>.
  </p>
</DocPage>
