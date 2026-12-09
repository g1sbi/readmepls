import type { TierConfig } from "@readmepls/core";

/** The deployment's tier inputs, read from env once per request. */
export function tierConfig(): TierConfig {
  return {
    selfHosted: process.env.SELF_HOSTED === "true",
    aiProviderConfigured:
      Boolean(process.env.ANTHROPIC_API_KEY) ||
      process.env.AI_PROVIDER === "mock",
  };
}
