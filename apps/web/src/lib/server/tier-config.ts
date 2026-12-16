import {
  aiConfigured,
  resolveAiConfig,
  type TierConfig,
} from "@readmepls/core";

/** The deployment's tier inputs, read from env once per request. Whether AI
 *  is available uses the same rule the worker uses to pick its provider. */
export function tierConfig(): TierConfig {
  return {
    selfHosted: process.env.SELF_HOSTED === "true",
    aiProviderConfigured: aiConfigured(resolveAiConfig(process.env)),
  };
}
