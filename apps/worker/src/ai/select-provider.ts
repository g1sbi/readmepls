import { resolveAiConfig, type AiConfig, type AiEnv } from "@readmepls/core";
import type { AIProvider } from "./provider.js";
import { MockAIProvider } from "./mock-provider.js";
import { NullAIProvider } from "./null-provider.js";

export type ProviderFactories = {
  makeClaude: (c: { apiKey: string; model: string }) => AIProvider;
  makeOpenAICompatible: (
    c: Extract<AiConfig, { kind: "openai-compatible" }>,
  ) => AIProvider;
  log: (message: string) => void;
};

/**
 * Pick the AI provider from env via the shared rule (@readmepls/core
 * resolveAiConfig). `AI_PROVIDER=mock` wires the deterministic MockAIProvider
 * for the offline smoke test. With nothing configured (a self-hosted deploy
 * with AI off), NullAIProvider lets extraction complete with empty
 * tags/summary. Unusable settings (a typo, a missing key) are logged and also
 * fall back to NullAIProvider rather than crash-looping the worker. Real
 * providers are built through injected factories so their clients (and keys)
 * are only constructed when used.
 */
export function selectAiProvider(
  env: AiEnv,
  factories: ProviderFactories,
): AIProvider {
  const config = resolveAiConfig(env);
  switch (config.kind) {
    case "mock":
      return new MockAIProvider({ tags: ["smoke"], summary: "ok" });
    case "anthropic":
      return factories.makeClaude({
        apiKey: config.apiKey,
        model: config.model,
      });
    case "openai-compatible":
      return factories.makeOpenAICompatible(config);
    case "invalid":
      factories.log(`AI is off: ${config.reason}`);
      return new NullAIProvider();
    case "off":
      return new NullAIProvider();
  }
}
