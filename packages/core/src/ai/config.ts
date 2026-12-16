// Which AI provider a deployment uses, read from env. The worker builds its
// provider from this, and the web app asks it whether AI is available, so both
// agree on one rule. Spec: docs/superpowers/specs/2026-12-16-ai-provider-choice-design.md

export type AiPresetName =
  | "openai"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq"
  | "openrouter";

export type TokenField = "max_tokens" | "max_completion_tokens";

/** Request tuning sent alongside the default model only: a model the operator
 *  picks may not accept it (e.g. a reasoning setting on a non-thinking model). */
type Tuning = { maxTokens?: number; extraBody?: Record<string, unknown> };

type Preset = {
  baseUrl: string;
  defaultModel: string;
  /** Name of the reply-length field, when the provider has deprecated
   *  max_tokens for all its models. */
  tokenField?: TokenField;
  defaultModelTuning?: Tuning;
};

/** OpenAI-compatible endpoints and a small, cheap default model per provider
 *  (checked against each provider's docs on 2026-12-16). */
export const AI_PRESETS: Record<AiPresetName, Preset> = {
  openai: {
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-6-luna",
    // OpenAI's current models reason before replying and reject max_tokens;
    // low effort plus room for the reasoning keeps the JSON from being cut off.
    tokenField: "max_completion_tokens",
    defaultModelTuning: {
      maxTokens: 4096,
      extraBody: { reasoning_effort: "low" },
    },
  },
  google: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-3.5-flash-lite",
    // Gemini 3+ can't turn thinking off; keep it minimal so the reply budget
    // isn't spent before the JSON.
    defaultModelTuning: { extraBody: { reasoning_effort: "minimal" } },
  },
  mistral: {
    baseUrl: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
  },
  deepseek: {
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-flash",
  },
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.1-8b-instant",
  },
  openrouter: {
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "meta-llama/llama-3.1-8b-instruct",
  },
};

export const DEFAULT_ANTHROPIC_MODEL = "claude-haiku-4-5";

export type AiEnv = {
  AI_PROVIDER?: string;
  AI_API_KEY?: string;
  AI_MODEL?: string;
  AI_BASE_URL?: string;
  /** Legacy: installs from before provider choice set only this. */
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
      tokenField?: TokenField;
      maxTokens?: number;
      extraBody?: Record<string, unknown>;
    }
  | { kind: "invalid"; reason: string };

// Providers whose own catalogs never use claude-* names. A leftover
// AI_MODEL=claude-haiku-4-5 from the old .env.example would fail every call.
const REJECTS_CLAUDE_MODEL = new Set<string>([
  "openai",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

const clean = (v: string | undefined): string | undefined => {
  const t = v?.trim();
  return t ? t : undefined;
};

// Credentials in the URL would end up in logs and error messages; keys belong
// in AI_API_KEY.
function isSafeBaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const isPreset = (name: string): name is AiPresetName =>
  Object.prototype.hasOwnProperty.call(AI_PRESETS, name);

export function resolveAiConfig(env: AiEnv): AiConfig {
  const provider = clean(env.AI_PROVIDER)?.toLowerCase();
  const apiKey = clean(env.AI_API_KEY);
  const model = clean(env.AI_MODEL);
  const baseUrl = clean(env.AI_BASE_URL);
  const legacyKey = clean(env.ANTHROPIC_API_KEY);

  if (provider === "mock") return { kind: "mock" };

  if (!provider) {
    if (legacyKey)
      return {
        kind: "anthropic",
        apiKey: legacyKey,
        model: model ?? DEFAULT_ANTHROPIC_MODEL,
      };
    if (apiKey || baseUrl)
      return {
        kind: "invalid",
        reason:
          "AI_API_KEY or AI_BASE_URL is set but AI_PROVIDER is empty; set AI_PROVIDER",
      };
    return { kind: "off" };
  }

  if (provider === "anthropic") {
    const key = apiKey ?? legacyKey;
    if (!key)
      return {
        kind: "invalid",
        reason: "AI_PROVIDER=anthropic needs AI_API_KEY",
      };
    return {
      kind: "anthropic",
      apiKey: key,
      model: model ?? DEFAULT_ANTHROPIC_MODEL,
    };
  }

  if (provider === "custom") {
    if (!baseUrl)
      return {
        kind: "invalid",
        reason: "AI_PROVIDER=custom needs AI_BASE_URL",
      };
    if (!isSafeBaseUrl(baseUrl))
      return {
        kind: "invalid",
        reason:
          "AI_BASE_URL must be an http(s) URL without a username or password",
      };
    if (!model)
      return { kind: "invalid", reason: "AI_PROVIDER=custom needs AI_MODEL" };
    return {
      kind: "openai-compatible",
      provider: "custom",
      baseUrl,
      ...(apiKey ? { apiKey } : {}),
      model,
    };
  }

  if (isPreset(provider)) {
    if (!apiKey)
      return {
        kind: "invalid",
        reason: `AI_PROVIDER=${provider} needs AI_API_KEY`,
      };
    if (model && REJECTS_CLAUDE_MODEL.has(provider) && /^claude-/i.test(model))
      return {
        kind: "invalid",
        reason: `AI_MODEL=${model} is a Claude model; clear AI_MODEL or pick a ${provider} model`,
      };
    const preset = AI_PRESETS[provider];
    const tuning = model ? undefined : preset.defaultModelTuning;
    return {
      kind: "openai-compatible",
      provider,
      baseUrl: preset.baseUrl,
      apiKey,
      model: model ?? preset.defaultModel,
      ...(preset.tokenField ? { tokenField: preset.tokenField } : {}),
      ...(tuning?.maxTokens ? { maxTokens: tuning.maxTokens } : {}),
      ...(tuning?.extraBody ? { extraBody: tuning.extraBody } : {}),
    };
  }

  // Echo only values that look like a provider name: a key pasted into the
  // wrong line must not end up in the worker log.
  const shown = /^[a-z0-9_-]{1,20}$/.test(provider) ? ` "${provider}"` : "";
  return {
    kind: "invalid",
    reason: `Unknown AI_PROVIDER${shown}; expected one of anthropic, ${Object.keys(AI_PRESETS).join(", ")}, custom`,
  };
}

/** Whether the deployment can run AI (used for tiers and export). */
export function aiConfigured(config: AiConfig): boolean {
  return (
    config.kind === "mock" ||
    config.kind === "anthropic" ||
    config.kind === "openai-compatible"
  );
}
