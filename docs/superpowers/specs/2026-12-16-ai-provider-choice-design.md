# Choose the AI provider, including self-hosted models — design

Issue: #66. Unblocks the landing page (`feat/landing-marker`), whose Pro strip says "Works with
most providers, or a model you run yourself."

## Intent

Automatic tags and summaries only work with Anthropic today: the worker's only real provider is
`ClaudeProvider`, and everything that decides "is AI on?" checks `ANTHROPIC_API_KEY`. Self-hosters
shouldn't need an Anthropic account. The owner wants self-hosters to get a wide choice of
providers, including a model they run themselves, as a selling point of self-hosting.

## Goals

- A self-hoster picks a provider in `.env` from a documented list: `anthropic`, `openai`,
  `google`, `mistral`, `deepseek`, `groq`, `openrouter`, plus `custom` for any OpenAI-style
  server (Ollama, LM Studio, vLLM, llama.cpp server, LocalAI, Together, xAI, …).
- Everything that decides whether AI is available (worker, tier logic, export) agrees on one
  rule, read from the same settings.
- Existing installs keep working with no `.env` change.
- A model that returns unusable output, or a provider that errors, no longer fails the save.

## Non-goals

- A settings screen, an instance-owner role, or keys stored in the database (owner chose `.env`).
- Per-user keys on the hosted service. The hosted service keeps running Anthropic.
- New AI features, prompt changes, or changes to semantic search (it already runs a local
  embedding model, `EMBED_PROVIDER`).
- Live tests against real providers (tests use mocked network, per CLAUDE.md).

## Anti-goals

- Promising in the guide that every provider is verified. The guide lists them as supported
  through their OpenAI-compatible API, nothing more.
- Breaking an existing install that only sets `ANTHROPIC_API_KEY`.
- Sending API keys anywhere but the chosen provider, or to the browser.

## Constraints

- `AIProvider` interface stays as is: `tagAndSummarize(text): Promise<AITagResult>`
  (`apps/worker/src/ai/provider.ts`). New providers implement it; the rest of the worker doesn't
  change beyond wiring and the error fallback below.
- Validate at boundaries with Zod: env settings and provider output (`AITagResult` already parses
  the reply).
- No new npm dependencies (owner picked option 1 below).
- Tests mock the network; no live calls.
- The smoke test keeps `AI_PROVIDER=mock`.

## Approaches considered

1. **Two providers in code (chosen).** Keep `ClaudeProvider`; add one `OpenAICompatibleProvider`
   that POSTs to `{baseUrl}/chat/completions` with plain `fetch`. Named providers are presets (a
   base URL and a default model); `custom` takes the operator's own base URL. No dependencies,
   all code ours and testable. Cost: provider quirks are ours to handle.
2. **Vercel AI SDK** (`ai` + one package per provider): native APIs and structured-output
   helpers, but about six new worker dependencies through esbuild bundling, and self-hosted
   models still need a custom base URL, so it saves little.
3. Dropped: one official SDK per provider (five times the code for one prompt).

The owner picked approach 1.

## Design

### Settings (`.env`)

| Variable            | Meaning                                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `AI_PROVIDER`       | `anthropic`, `openai`, `google`, `mistral`, `deepseek`, `groq`, `openrouter`, `custom`, or `mock` (smoke test only). |
| `AI_API_KEY`        | Key for the chosen provider. Optional for `custom` (local servers often need none).                                  |
| `AI_MODEL`          | Model name. Optional for named providers (each has a default); required for `custom`.                                |
| `AI_BASE_URL`       | Required for `custom`; ignored otherwise. E.g. `http://ollama:11434/v1`.                                             |
| `ANTHROPIC_API_KEY` | Kept for existing installs (see Compatibility).                                                                      |

Presets (base URLs are the providers' documented OpenAI-compatible endpoints; the builder
confirms each, and the default model names, against current provider docs when building):

| Provider     | Base URL                                                  |
| ------------ | --------------------------------------------------------- |
| `openai`     | `https://api.openai.com/v1`                               |
| `google`     | `https://generativelanguage.googleapis.com/v1beta/openai` |
| `mistral`    | `https://api.mistral.ai/v1`                               |
| `deepseek`   | `https://api.deepseek.com/v1`                             |
| `groq`       | `https://api.groq.com/openai/v1`                          |
| `openrouter` | `https://openrouter.ai/api/v1`                            |

Default models: a small, cheap, current model per provider (builder's call, documented in
`.env.example`); `anthropic` keeps `claude-haiku-4-5`.

### One shared rule: `resolveAiConfig`

A pure function in `@readmepls/core` (both web and worker depend on core; builder confirms the
worker does, else adds it) that reads the env shape and returns a union:

- `{ kind: "off" }`: no provider configured.
- `{ kind: "mock" }`
- `{ kind: "anthropic", apiKey, model }`
- `{ kind: "openai-compatible", provider, baseUrl, apiKey?, model }`
- `{ kind: "invalid", reason }`: e.g. `custom` without `AI_BASE_URL` or `AI_MODEL`, a named
  provider without a key, an unknown `AI_PROVIDER` value, `AI_PROVIDER` empty while
  `AI_API_KEY` or `AI_BASE_URL` is set (my call: never guess where a key goes; the reason says
  "set AI_PROVIDER"), or a leftover `claude-*` `AI_MODEL` with `openai`, `google`, `mistral`,
  `deepseek` or `groq` (my call: most existing `.env` files carry `AI_MODEL=claude-haiku-4-5`
  from the old example; sending it to another provider would fail every save quietly. Not
  applied to `openrouter`/`custom`, where such names can be legitimate via proxies).

Uses:

- Worker (`select-provider.ts`) builds the provider from it. `invalid` logs the reason once at
  startup and behaves like `off` (my call: a typo in `.env` shouldn't crash-loop the worker,
  matching today's no-key behaviour, but it must be visible in the logs).
- `tier-config.ts` and `routes/api/export/+server.ts` set `aiProviderConfigured` from it
  (`kind` is not `off`/`invalid`), replacing their `ANTHROPIC_API_KEY` checks. Today the export
  route duplicates that check; it should call the same helper (`tierConfig()`).

### Compatibility (existing installs)

- `AI_PROVIDER` empty and `ANTHROPIC_API_KEY` set → `anthropic`, exactly as today.
- `AI_PROVIDER=anthropic` uses `AI_API_KEY`, falling back to `ANTHROPIC_API_KEY`.
- `AI_PROVIDER` empty and nothing set → `off` (today's NullAIProvider behaviour).
- `AI_MODEL=claude-haiku-4-5` in an existing `.env` keeps working with Anthropic. The new
  `.env.example` leaves `AI_MODEL` empty so each provider's default applies.

### `OpenAICompatibleProvider`

- `POST {baseUrl}/chat/completions`, `Authorization: Bearer {apiKey}` when a key is set,
  body `{ model, messages: [{ role: "user", content: PROMPT + text.slice(0, 12000) }],
max_tokens: 512 }`. Same prompt and truncation as `ClaudeProvider` (share the constant).
- Reads `choices[0].message.content`. Does not rely on any provider's JSON mode, because support
  varies. Before parsing, strip a leading `<think>…</think>` block (reasoning models people run
  locally, e.g. deepseek-r1, qwen3, emit one) and tolerate a reply wrapped in a Markdown code
  fence (common with small local models), then `AITagResult.parse(JSON.parse(…))`.
- `max_tokens` 1024 (my call: room for models that think before answering; still cheap). For
  `google`, the builder picks a default model and request settings that don't spend the budget
  on hidden reasoning (e.g. a non-thinking Flash model, or the endpoint's reasoning-effort
  setting turned down), verified against Google's docs.
- A request timeout (builder's call, generous enough for a local model on a CPU, e.g. 60s).
- Non-2xx responses throw an error carrying the status and provider name, never the key.
- `fetch` is injected, so tests mock it.

### Failure fallback (behaviour change)

Today an exception from `tagAndSummarize` fails the whole job (`apps/worker/src/worker.ts:52`).
New: the worker catches it, logs the provider name and error (no key, no article text), and
continues as if AI hadn't run for this job: `upsertContent` gets `keepAi: true`, so tags and a
summary an earlier run stored on the shared content row are kept, not wiped (my call; on the
hosted service an Anthropic outage must not erase existing tags). The article saves with its
extracted excerpt. No new "AI failed" state: re-running AI is the existing retry
(`/api/retry`), so no data-model change. Covers provider errors, timeouts, and unparsable replies. (Owner agreed to this
in conversation: a weak model shouldn't fail the save.)

### Docs and config

- `.env.example`: the new variables with the provider list, one example per kind (a named
  provider, and `custom` with Ollama), and the compatibility note. `SELF_HOSTED` comment stops
  saying "if ANTHROPIC_API_KEY is set".
- Site `/docs` step 7 ("AI features: on or off", anchor `#api-key`): explains picking a provider,
  lists them, shows the Ollama example, notes the list is "supported through their
  OpenAI-compatible API" without claiming each is verified. Keeps the "no tiers" point. This
  lives on the `feat/landing-marker` branch's restyled page, so the docs change lands after that
  branch merges, or is rebased onto it (see Ordering).
- Local models from Docker (my call): the worker container can't reach the host's
  `localhost`. Add `extra_hosts: ["host.docker.internal:host-gateway"]` to the worker in
  `compose.yml` (harmless elsewhere), and document two cases: a model server on the host
  (`AI_BASE_URL=http://host.docker.internal:11434/v1`) and one running as another service on the
  compose network (`http://ollama:11434/v1`, the operator adds that service). No Ollama service
  ships in `compose.yml`.
- `ClaudeProvider` gets the same request timeout (builder: the SDK's `timeout` option, and
  `maxRetries` kept low) so a stuck call can't hold a job lock for minutes.
- `README.md` self-host section and `docs/deploy/staging.md`: replace `ANTHROPIC_API_KEY`-only
  wording. `compose.yml` already passes `.env` to web and worker via `env_file`; check that, and
  that its `AI_PROVIDER: ${AI_PROVIDER:-}` override doesn't blank the new value.
- Close #66 from the shipping commit.

## Ordering

- Branch from `develop`, independent of `feat/landing-marker` except the `/docs` step 7 text.
  My call: build #66 first, merge it to `develop`, then rebase `feat/landing-marker` on it and
  update step 7 there (the restyled docs page lives on that branch). The landing sentence then
  ships true.

## Left to the builder

- Default model per named provider, and confirming each preset base URL against current docs.
- Exact timeout value and log wording.
- How `resolveAiConfig` reports `invalid` reasons (message text).
- Test layout, following existing `claude-provider.test.ts` and `select-provider.test.ts`.

## Done when

- Each kind (`off`, `mock`, `anthropic`, each named preset, `custom`, `invalid`) is covered by
  unit tests of `resolveAiConfig`; `OpenAICompatibleProvider` is tested with a mocked `fetch`
  (success, fenced JSON, `<think>` prefix, non-2xx, timeout, malformed reply); the worker
  fallback is tested, including that it keeps previously stored tags.
- An install with only `ANTHROPIC_API_KEY` behaves exactly as before (test).
- Tier and export use the shared rule (tests updated); no code path checks `ANTHROPIC_API_KEY`
  directly except `resolveAiConfig`'s compatibility branch.
- `.env.example`, README, staging doc updated; full suite, typecheck and lint pass; worker and
  web Docker images build; smoke test still passes with `AI_PROVIDER=mock`.
