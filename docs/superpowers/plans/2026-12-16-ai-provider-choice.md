# Choose the AI Provider Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Self-hosters pick their AI provider in `.env` (Anthropic, seven OpenAI-style presets, or any custom OpenAI-style server), with one shared rule for "is AI on?" and a save that survives a failing model.

**Architecture:** A pure `resolveAiConfig(env)` in `@readmepls/core` turns env into a union; the worker builds either the existing `ClaudeProvider` or a new fetch-based `OpenAICompatibleProvider` from it, and the web app's tier/export checks use it too. The worker catches provider failures and keeps stored tags.

**Tech Stack:** TypeScript (strict), Zod, Vitest, Node 22 `fetch`, `@anthropic-ai/sdk` (existing), SvelteKit server routes, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-16-ai-provider-choice-design.md` (issue #66)

## Global Constraints

- Branch `feat/ai-provider-choice` (exists, off `develop`). Never push. Conventional Commits ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; the shipping commit body says `Closes #66`.
- TDD: failing test first, every task. Run tests with `pnpm exec vitest run <pattern>` (never `pnpm --filter … test`).
- No new npm dependencies.
- `AIProvider` interface unchanged: `tagAndSummarize(text: string): Promise<AITagResult>`.
- Provider values: `anthropic`, `openai`, `google`, `mistral`, `deepseek`, `groq`, `openrouter`, `custom`, `mock`.
- Env: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, legacy `ANTHROPIC_API_KEY`. Empty/whitespace values count as unset.
- Prompt and input truncation identical for both providers: existing `PROMPT`, `text.slice(0, 12000)`; `max_tokens` 1024 for the OpenAI-style provider.
- Keys never in errors, logs, or anything sent to the browser.
- No code outside `resolveAiConfig` reads `ANTHROPIC_API_KEY`.
- Tests mock the network; no live provider calls.

## Review Focus

1. **Hand-typed `.env` values** (`AI_PROVIDER=OpenAI`, trailing spaces): treated as `openai`. Test in Task 1.
2. **`AI_BASE_URL` with a trailing slash** (`http://host.docker.internal:11434/v1/`): request goes to `…/v1/chat/completions`, no `//`. Test in Task 2.
3. **200 reply with no usable content** (missing `choices`, empty `content`, e.g. a Gemini thinking budget spent): throws a clear error, so the worker falls back to no tags. Test in Task 2.
4. **401 from a provider**: the thrown error names the provider and status and does not contain the key. Test in Task 2.
5. **Existing install** (`ANTHROPIC_API_KEY` + `AI_MODEL=claude-haiku-4-5`, no `AI_PROVIDER`) stays Anthropic, and `AI_PROVIDER=mock` wins over any keys. Test in Task 1.

---

### Task 1: `resolveAiConfig` in core

**Files:**

- Create: `packages/core/src/ai/config.ts`, `packages/core/src/ai/config.test.ts`
- Modify: `packages/core/src/index.ts` (add `export * from "./ai/config.js";`)

**Interfaces:**

- Produces:

  ```ts
  export type AiPresetName =
    | "openai"
    | "google"
    | "mistral"
    | "deepseek"
    | "groq"
    | "openrouter";
  export const AI_PRESETS: Record<
    AiPresetName,
    { baseUrl: string; defaultModel: string }
  >;
  export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-4-5";
  export type AiEnv = {
    AI_PROVIDER?: string;
    AI_API_KEY?: string;
    AI_MODEL?: string;
    AI_BASE_URL?: string;
    ANTHROPIC_API_KEY?: string;
  };
  export type AiConfig =
    | { kind: "off" }
    | { kind: "mock" }
    | { kind: "anthropic"; apiKey: string; model: string }
    | {
        kind: "openai-compatible";
        provider: AiPresetName | "custom";
        baseUrl: string;
        apiKey?: string;
        model: string;
      }
    | { kind: "invalid"; reason: string };
  export function resolveAiConfig(env: AiEnv): AiConfig;
  export function aiConfigured(config: AiConfig): boolean; // true for mock, anthropic, openai-compatible
  ```

- [x] **Step 1: Verify presets.** Check each provider's current docs (WebFetch/WebSearch) for its OpenAI-compatible base URL and pick a small, cheap, current default model; for `google` pick a default that doesn't spend output on hidden reasoning (spec §OpenAICompatibleProvider). Start from the spec's URL table. Record URLs and models in the ledger with the doc link for each.
- [x] **Step 2: Write failing tests** in `config.test.ts`:
  - `{}` → `{ kind: "off" }`; `{ AI_PROVIDER: "  " }` → off.
  - `{ AI_PROVIDER: "mock", ANTHROPIC_API_KEY: "k", AI_API_KEY: "k" }` → `{ kind: "mock" }`.
  - legacy: `{ ANTHROPIC_API_KEY: "sk-a" }` → `{ kind: "anthropic", apiKey: "sk-a", model: "claude-haiku-4-5" }`; with `AI_MODEL: "claude-haiku-4-5"` the same.
  - `{ AI_PROVIDER: "anthropic", AI_API_KEY: "a", ANTHROPIC_API_KEY: "b" }` → apiKey `"a"`; without `AI_API_KEY` → `"b"`; neither → `kind: "invalid"`.
  - `{ AI_PROVIDER: " OpenAI ", AI_API_KEY: "k" }` → `{ kind: "openai-compatible", provider: "openai", baseUrl: AI_PRESETS.openai.baseUrl, apiKey: "k", model: AI_PRESETS.openai.defaultModel }`.
  - one case per other preset (`google`, `mistral`, `deepseek`, `groq`, `openrouter`) with its preset URL; `AI_MODEL` overrides the default.
  - named preset without key → invalid; reason contains `AI_API_KEY`.
  - `{ AI_PROVIDER: "custom", AI_BASE_URL: "http://host.docker.internal:11434/v1", AI_MODEL: "llama3.2" }` → openai-compatible, provider `custom`, no `apiKey`; missing `AI_BASE_URL` → invalid mentioning `AI_BASE_URL`; missing `AI_MODEL` → invalid mentioning `AI_MODEL`.
  - `{ AI_PROVIDER: "openai", AI_API_KEY: "k", AI_MODEL: "claude-haiku-4-5" }` → invalid (reason mentions `AI_MODEL`); same for google/mistral/deepseek/groq; for `openrouter` and `custom` a `claude-*` model is accepted.
  - `{ AI_API_KEY: "k" }` and `{ AI_BASE_URL: "http://x" }` (no provider) → invalid, reason contains `AI_PROVIDER`.
  - `{ AI_PROVIDER: "cohere" }` → invalid, reason contains `cohere`.
  - `aiConfigured`: true for mock/anthropic/openai-compatible, false for off/invalid.
  - no reason string contains the key value (assert over every invalid case above).
- [x] **Step 3: Run** `pnpm exec vitest run packages/core/src/ai` → FAIL (module missing).
- [x] **Step 4: Implement** `config.ts`: trim every value, lowercase `AI_PROVIDER`; Zod not needed (plain string checks). Keep it one pure function.
- [x] **Step 5: Run** the same command → PASS; `pnpm exec vitest run packages/core` → PASS (boundary test included).
- [x] **Step 6: Commit** `feat(core): resolve the AI provider settings from env`.

### Task 2: `OpenAICompatibleProvider` and shared reply parsing

**Files:**

- Create: `apps/worker/src/ai/prompt.ts`, `apps/worker/src/ai/prompt.test.ts`, `apps/worker/src/ai/openai-compatible-provider.ts`, `apps/worker/src/ai/openai-compatible-provider.test.ts`
- Modify: `apps/worker/src/ai/claude-provider.ts` (use `prompt.ts`)

**Interfaces:**

- Produces in `prompt.ts`: `export const TAG_PROMPT: string` (the existing `PROMPT`, moved), `export const MAX_INPUT_CHARS = 12000`, `export function parseTagReply(raw: string): AITagResult` (strips one leading `<think>…</think>` block, then a surrounding Markdown code fence with optional `json` tag, then `AITagResult.parse(JSON.parse(…))`; throws on anything else).
- Produces: `class OpenAICompatibleProvider implements AIProvider`, constructor `(opts: { provider: string; baseUrl: string; apiKey?: string; model: string; fetchFn?: typeof fetch; timeoutMs?: number })`, default `timeoutMs` 60000, default `fetchFn` global `fetch`.

- [x] **Step 1: Write failing tests.**
  - `prompt.test.ts`: plain JSON parses; `"```json\n{…}\n```"` parses; `"<think>reasoning</think>\n{…}"` parses; think + fence parses; `"not json"` throws; valid JSON failing `AITagResult` throws.
  - `openai-compatible-provider.test.ts` with a `vi.fn()` fetch returning `new Response(JSON.stringify({ choices: [{ message: { content: '{"tags":["a"],"summary":"s"}' } }] }))`:
    - `posts the prompt to {baseUrl}/chat/completions` → URL `http://h/v1/chat/completions` for baseUrl `http://h/v1/` (trailing slash), method POST, body has `model`, `max_tokens: 1024`, one user message starting with `TAG_PROMPT` and containing at most `MAX_INPUT_CHARS` of the input.
    - `sends a Bearer key when set and none when not` → `Authorization: Bearer k` / header absent.
    - `returns parsed tags` → `{ tags: ["a"], summary: "s" }`.
    - `throws on non-2xx without leaking the key` → status 401, error message contains `openai` and `401`, does not contain `"k-secret"`.
    - `throws on a reply with no content` → `{ choices: [] }` and `{ choices: [{ message: { content: "" } }] }` both reject.
    - `aborts after the timeout` → fetch that never resolves until its `signal` aborts, `timeoutMs: 10`, rejects.
- [x] **Step 2: Run** `pnpm exec vitest run apps/worker/src/ai/prompt apps/worker/src/ai/openai-compatible` → FAIL.
- [x] **Step 3: Implement** both files; `ClaudeProvider` switches to `TAG_PROMPT`, `MAX_INPUT_CHARS`, `parseTagReply` (its existing tests must stay green unchanged). Timeout via `AbortSignal.timeout(timeoutMs)`.
- [x] **Step 4: Run** `pnpm exec vitest run apps/worker/src/ai` → PASS.
- [x] **Step 5: Commit** `feat(worker): OpenAI-compatible AI provider`.

### Task 3: Worker picks the provider from `resolveAiConfig`

**Files:**

- Modify: `apps/worker/src/ai/select-provider.ts`, `apps/worker/src/ai/select-provider.test.ts`, `apps/worker/src/main.ts:44,74-80`

**Interfaces:**

- Consumes: `resolveAiConfig`, `AiEnv`, `AiConfig` (Task 1); `OpenAICompatibleProvider` (Task 2).
- Produces:

  ```ts
  export type ProviderFactories = {
    makeClaude: (c: { apiKey: string; model: string }) => AIProvider;
    makeOpenAICompatible: (
      c: Extract<AiConfig, { kind: "openai-compatible" }>,
    ) => AIProvider;
    log: (message: string) => void;
  };
  export function selectAiProvider(
    env: AiEnv,
    factories: ProviderFactories,
  ): AIProvider;
  ```

- [x] **Step 1: Rewrite tests (failing):** mock → `MockAIProvider`, no factory called; `{ ANTHROPIC_API_KEY: "sk" }` → `makeClaude({ apiKey: "sk", model: "claude-haiku-4-5" })` once; `{ AI_PROVIDER: "groq", AI_API_KEY: "k" }` → `makeOpenAICompatible` called with `provider: "groq"`; `{}` → `NullAIProvider`, `log` not called; `{ AI_PROVIDER: "custom" }` → `NullAIProvider` and `log` called once with a message containing `AI_BASE_URL`.
- [x] **Step 2: Run** `pnpm exec vitest run apps/worker/src/ai/select-provider` → FAIL.
- [x] **Step 3: Implement.** `main.ts`: drop the module-level `model` and `requireEnv("ANTHROPIC_API_KEY")`; `makeClaude` builds `new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 })`; `makeOpenAICompatible` builds `OpenAICompatibleProvider`; `log` is `console.error` prefixed `[worker ${workerId}]`. Log the chosen provider kind (not the key) once at startup.
- [x] **Step 4: Run** `pnpm exec vitest run apps/worker` → PASS; `pnpm typecheck` → clean.
- [x] **Step 5: Commit** `feat(worker): choose the AI provider from env settings`.

### Task 4: A failing provider doesn't fail the save

**Files:**

- Modify: `apps/worker/src/worker.ts:50-53,87`, `apps/worker/src/worker.integration.test.ts`

- [x] **Step 1: Write failing integration tests** in the existing `describe("processJob")`, using a provider `{ tagAndSummarize: () => Promise.reject(new Error("boom")) }`:
  - `a provider error still finishes the job with the extracted excerpt` → job status `done`, content row exists, `excerpt` equals the extractor's excerpt, tags empty.
  - `a provider error keeps tags stored by an earlier run` → process once with `MockAIProvider({ tags: ["kept"], summary: "Earlier." })`, retry the same job (reset to queued as `/api/retry` does) with the failing provider, content row still has tags `["kept"]` and summary-derived excerpt `"Earlier."`.
- [x] **Step 2: Run** `pnpm exec vitest run apps/worker/src/worker.integration` → FAIL (job fails with "boom").
- [x] **Step 3: Implement:** wrap the `tagAndSummarize` call in try/catch; on error `console.error` a line with the error message only (no article text), keep `{ tags: [], summary: "" }`, and pass `keepAi: true` to `upsertContent` when AI didn't succeed (`keepAi: !aiSucceeded`).
- [x] **Step 4: Run** `pnpm exec vitest run apps/worker` → PASS.
- [x] **Step 5: Commit** `fix(worker): keep saving when the AI provider fails`.

### Task 5: Web uses the shared rule

**Files:**

- Modify: `apps/web/src/lib/server/tier-config.ts`, `apps/web/src/lib/server/tier-config.test.ts`, `apps/web/src/routes/api/export/+server.ts:50-55`

**Interfaces:**

- Consumes: `resolveAiConfig`, `aiConfigured` (Task 1). `tierConfig()` keeps its signature.

- [x] **Step 1: Add failing tests** to `tier-config.test.ts` (stub every AI env var to `""` in each test first): `AI_PROVIDER=openai` + `AI_API_KEY=k` → configured; `AI_PROVIDER=custom` + `AI_BASE_URL` + `AI_MODEL` (no key) → configured; `AI_PROVIDER=custom` without base URL → not configured; existing three tests unchanged.
- [x] **Step 2: Run** `pnpm exec vitest run apps/web/src/lib/server/tier-config` → FAIL.
- [x] **Step 3: Implement:** `aiProviderConfigured: aiConfigured(resolveAiConfig(process.env))`; the export route replaces its inline `config` with `tierConfig()`.
- [x] **Step 4: Run** `pnpm exec vitest run apps/web` → PASS; `grep -rn "ANTHROPIC_API_KEY" apps packages --include=*.ts | grep -v test` → only `packages/core/src/ai/config.ts`.
- [x] **Step 5: Commit** `feat(web): decide AI availability with the shared provider rule`.

### Task 6: Config, compose and docs

**Files:**

- Modify: `.env.example:1-11`, `compose.yml` (worker service), `README.md` (self-host section near lines 42, 60), `docs/deploy/staging.md:79`, `apps/site/src/routes/docs/+page.svelte` (step 7), `apps/site/src/routes/docs/page.test.ts`

- [x] **Step 1: Write failing tests** in `docs/page.test.ts`: step 7 mentions `AI_PROVIDER`, lists every provider value (`anthropic`, `openai`, `google`, `mistral`, `deepseek`, `groq`, `openrouter`, `custom`), shows `host.docker.internal:11434/v1`, and contains "OpenAI-compatible"; it no longer tells readers to set only `ANTHROPIC_API_KEY`. Keep the existing "no tiers, no plans, no subscriptions" test.
- [x] **Step 2: Run** `pnpm exec vitest run apps/site/src/routes/docs` → FAIL.
- [x] **Step 3: Edit step 7** (keep the page's current lowercase style on develop; the landing branch restyles it on rebase): pick a provider, the list, a named-provider example (`AI_PROVIDER=openai`, `AI_API_KEY=…`), the Ollama example for both host (`http://host.docker.internal:11434/v1`) and compose-service (`http://ollama:11434/v1`) cases, "supported through their OpenAI-compatible API", and that existing `ANTHROPIC_API_KEY` installs keep working.
- [x] **Step 4: Edit config/docs:** `.env.example` AI block with the four variables, the provider list, `AI_MODEL` empty, the two examples, the legacy note, `AI_PROVIDER=mock` smoke-test note; `SELF_HOSTED` comment says "if an AI provider is configured". `compose.yml` worker gets `extra_hosts: ["host.docker.internal:host-gateway"]`; confirm web and worker load `.env` via `env_file` and that `AI_PROVIDER: ${AI_PROVIDER:-}` passes the `.env` value through (`docker compose config | grep AI_PROVIDER` with a test `.env` → shows the value). README and staging doc: replace Anthropic-only wording with "set `AI_PROVIDER` and its key (see `.env.example`)".
- [x] **Step 5: Run** `pnpm exec vitest run apps/site` → PASS; `pnpm lint` → clean (except the known untracked `.claude/settings.local.json`).
- [x] **Step 6: Commit** `docs: provider choice in .env.example, compose, README and the self-hosting guide`.

### Task 7: Verify and ship-ready

- [x] **Step 1:** `pnpm test`, `pnpm typecheck`, `pnpm lint` → all clean.
- [x] **Step 2:** `docker build -f apps/worker/Dockerfile .` and `docker build -f apps/web/Dockerfile .` → succeed.
- [x] **Step 3:** `scripts/smoke-test.sh` → passes (worker runs with `AI_PROVIDER=mock`).
- [x] **Step 4:** Whole-branch review (`superpowers:requesting-code-review`); fix Critical/Important with a failing test first.
- [x] **Step 5:** Final commit message for the squash carries `Closes #66`. Report to the owner; merging to `develop`, then rebasing `feat/landing-marker` and resolving its `/docs` step 7 against this text, waits for the owner's go.
