import { describe, expect, it } from "vitest";
import {
  AI_PRESETS,
  aiConfigured,
  resolveAiConfig,
  type AiConfig,
  type AiEnv,
} from "./config.js";

const invalidReason = (env: AiEnv): string => {
  const c = resolveAiConfig(env);
  expect(c.kind).toBe("invalid");
  return (c as Extract<AiConfig, { kind: "invalid" }>).reason;
};

describe("resolveAiConfig", () => {
  it("is off with nothing set, or only whitespace", () => {
    expect(resolveAiConfig({})).toEqual({ kind: "off" });
    expect(resolveAiConfig({ AI_PROVIDER: "  " })).toEqual({ kind: "off" });
  });

  it("mock wins over any keys", () => {
    expect(
      resolveAiConfig({
        AI_PROVIDER: "mock",
        ANTHROPIC_API_KEY: "k",
        AI_API_KEY: "k",
      }),
    ).toEqual({ kind: "mock" });
  });

  it("keeps an existing Anthropic-only install as it is", () => {
    const expected = {
      kind: "anthropic",
      apiKey: "sk-a",
      model: "claude-haiku-4-5",
    };
    expect(resolveAiConfig({ ANTHROPIC_API_KEY: "sk-a" })).toEqual(expected);
    expect(
      resolveAiConfig({
        ANTHROPIC_API_KEY: "sk-a",
        AI_MODEL: "claude-haiku-4-5",
      }),
    ).toEqual(expected);
  });

  it("anthropic prefers AI_API_KEY, falls back to ANTHROPIC_API_KEY", () => {
    const a = resolveAiConfig({
      AI_PROVIDER: "anthropic",
      AI_API_KEY: "a",
      ANTHROPIC_API_KEY: "b",
    });
    expect(a).toMatchObject({ kind: "anthropic", apiKey: "a" });
    expect(
      resolveAiConfig({ AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "b" }),
    ).toMatchObject({ kind: "anthropic", apiKey: "b" });
    expect(invalidReason({ AI_PROVIDER: "anthropic" })).toContain("AI_API_KEY");
  });

  it("reads hand-typed provider names (case, spaces)", () => {
    expect(
      resolveAiConfig({ AI_PROVIDER: " OpenAI ", AI_API_KEY: "k" }),
    ).toEqual({
      kind: "openai-compatible",
      provider: "openai",
      baseUrl: AI_PRESETS.openai.baseUrl,
      apiKey: "k",
      model: AI_PRESETS.openai.defaultModel,
      tokenField: "max_completion_tokens",
      maxTokens: 4096,
      extraBody: { reasoning_effort: "low" },
    });
  });

  for (const name of [
    "google",
    "mistral",
    "deepseek",
    "groq",
    "openrouter",
  ] as const) {
    it(`${name} uses its preset, and AI_MODEL overrides the default`, () => {
      const c = resolveAiConfig({ AI_PROVIDER: name, AI_API_KEY: "k" });
      expect(c).toMatchObject({
        kind: "openai-compatible",
        provider: name,
        baseUrl: AI_PRESETS[name].baseUrl,
        model: AI_PRESETS[name].defaultModel,
      });
      expect(
        resolveAiConfig({
          AI_PROVIDER: name,
          AI_API_KEY: "k",
          AI_MODEL: "m-1",
        }),
      ).toMatchObject({ model: "m-1" });
    });
  }

  it("google asks for minimal reasoning so the reply isn't spent thinking", () => {
    expect(
      resolveAiConfig({ AI_PROVIDER: "google", AI_API_KEY: "k" }),
    ).toMatchObject({ extraBody: { reasoning_effort: "minimal" } });
  });

  it("a named provider needs a key", () => {
    expect(invalidReason({ AI_PROVIDER: "groq" })).toContain("AI_API_KEY");
  });

  it("custom needs a base URL and a model, not a key", () => {
    expect(
      resolveAiConfig({
        AI_PROVIDER: "custom",
        AI_BASE_URL: "http://host.docker.internal:11434/v1",
        AI_MODEL: "llama3.2",
      }),
    ).toEqual({
      kind: "openai-compatible",
      provider: "custom",
      baseUrl: "http://host.docker.internal:11434/v1",
      model: "llama3.2",
    });
    expect(
      invalidReason({ AI_PROVIDER: "custom", AI_MODEL: "llama3.2" }),
    ).toContain("AI_BASE_URL");
    expect(
      invalidReason({ AI_PROVIDER: "custom", AI_BASE_URL: "http://x/v1" }),
    ).toContain("AI_MODEL");
  });

  for (const name of [
    "openai",
    "google",
    "mistral",
    "deepseek",
    "groq",
  ] as const) {
    it(`${name} rejects a leftover claude-* AI_MODEL`, () => {
      expect(
        invalidReason({
          AI_PROVIDER: name,
          AI_API_KEY: "k",
          AI_MODEL: "claude-haiku-4-5",
        }),
      ).toContain("AI_MODEL");
    });
  }

  it("openrouter and custom accept claude-* model names", () => {
    expect(
      resolveAiConfig({
        AI_PROVIDER: "openrouter",
        AI_API_KEY: "k",
        AI_MODEL: "claude-haiku-4-5",
      }).kind,
    ).toBe("openai-compatible");
    expect(
      resolveAiConfig({
        AI_PROVIDER: "custom",
        AI_BASE_URL: "http://proxy/v1",
        AI_MODEL: "claude-haiku-4-5",
      }).kind,
    ).toBe("openai-compatible");
  });

  it("never guesses a provider for a stray key or base URL", () => {
    expect(invalidReason({ AI_API_KEY: "k" })).toContain("AI_PROVIDER");
    expect(invalidReason({ AI_BASE_URL: "http://x" })).toContain("AI_PROVIDER");
  });

  it("rejects a base URL with credentials in it, without echoing them", () => {
    const reason = invalidReason({
      AI_PROVIDER: "custom",
      AI_BASE_URL: "http://user:hunter2@host:11434/v1",
      AI_MODEL: "m",
    });
    expect(reason).toContain("AI_BASE_URL");
    expect(reason).not.toContain("hunter2");
  });

  it("rejects a base URL that isn't http(s)", () => {
    expect(
      invalidReason({
        AI_PROVIDER: "custom",
        AI_BASE_URL: "file:///etc/passwd",
        AI_MODEL: "m",
      }),
    ).toContain("AI_BASE_URL");
  });

  it("names an unknown provider", () => {
    expect(invalidReason({ AI_PROVIDER: "cohere" })).toContain("cohere");
  });

  it("doesn't echo a key pasted into AI_PROVIDER by mistake", () => {
    const reason = invalidReason({ AI_PROVIDER: "sk-proj-abc123def456ghi789" });
    expect(reason).not.toContain("abc123");
    expect(reason).toContain("AI_PROVIDER");
  });

  it("openai uses max_completion_tokens and low reasoning for its default model", () => {
    expect(
      resolveAiConfig({ AI_PROVIDER: "openai", AI_API_KEY: "k" }),
    ).toMatchObject({
      tokenField: "max_completion_tokens",
      maxTokens: 4096,
      extraBody: { reasoning_effort: "low" },
    });
  });

  it("preset tuning for the default model isn't applied to a model the user picks", () => {
    const google = resolveAiConfig({
      AI_PROVIDER: "google",
      AI_API_KEY: "k",
      AI_MODEL: "gemma-3-27b-it",
    });
    expect(google).not.toHaveProperty("extraBody");
    expect(google).not.toHaveProperty("maxTokens");
    const openai = resolveAiConfig({
      AI_PROVIDER: "openai",
      AI_API_KEY: "k",
      AI_MODEL: "gpt-6-terra",
    });
    expect(openai).not.toHaveProperty("extraBody");
    // OpenAI deprecated max_tokens for every model, so the field name stays.
    expect(openai).toMatchObject({ tokenField: "max_completion_tokens" });
  });

  it("never puts a key in a reason", () => {
    const secret = "sk-very-secret";
    const cases: AiEnv[] = [
      { AI_API_KEY: secret },
      { AI_PROVIDER: "cohere", AI_API_KEY: secret },
      { AI_PROVIDER: "openai", AI_API_KEY: secret, AI_MODEL: "claude-x" },
      { AI_PROVIDER: "custom", AI_API_KEY: secret },
    ];
    for (const env of cases) expect(invalidReason(env)).not.toContain(secret);
  });
});

describe("aiConfigured", () => {
  it("is true only for a provider that can run", () => {
    expect(aiConfigured({ kind: "mock" })).toBe(true);
    expect(aiConfigured(resolveAiConfig({ ANTHROPIC_API_KEY: "k" }))).toBe(
      true,
    );
    expect(
      aiConfigured(resolveAiConfig({ AI_PROVIDER: "openai", AI_API_KEY: "k" })),
    ).toBe(true);
    expect(aiConfigured({ kind: "off" })).toBe(false);
    expect(aiConfigured({ kind: "invalid", reason: "x" })).toBe(false);
  });
});
