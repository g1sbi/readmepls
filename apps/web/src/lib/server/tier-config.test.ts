import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { tierConfig } from "./tier-config.js";

const AI_VARS = [
  "AI_PROVIDER",
  "AI_API_KEY",
  "AI_MODEL",
  "AI_BASE_URL",
  "ANTHROPIC_API_KEY",
];

beforeEach(() => {
  for (const v of AI_VARS) vi.stubEnv(v, "");
});
afterEach(() => vi.unstubAllEnvs());

describe("tierConfig", () => {
  it("is hosted with no provider by default", () => {
    vi.stubEnv("SELF_HOSTED", "");
    expect(tierConfig()).toEqual({
      selfHosted: false,
      aiProviderConfigured: false,
    });
  });

  it("reads self-hosting and an Anthropic key", () => {
    vi.stubEnv("SELF_HOSTED", "true");
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-x");
    expect(tierConfig()).toEqual({
      selfHosted: true,
      aiProviderConfigured: true,
    });
  });

  it("counts the mock provider as configured", () => {
    vi.stubEnv("AI_PROVIDER", "mock");
    expect(tierConfig().aiProviderConfigured).toBe(true);
  });

  it("counts a named provider with a key as configured", () => {
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("AI_API_KEY", "k");
    expect(tierConfig().aiProviderConfigured).toBe(true);
  });

  it("counts a custom server without a key as configured", () => {
    vi.stubEnv("AI_PROVIDER", "custom");
    vi.stubEnv("AI_BASE_URL", "http://host.docker.internal:11434/v1");
    vi.stubEnv("AI_MODEL", "llama3.2");
    expect(tierConfig().aiProviderConfigured).toBe(true);
  });

  it("does not count unusable settings as configured", () => {
    vi.stubEnv("AI_PROVIDER", "custom");
    expect(tierConfig().aiProviderConfigured).toBe(false);
  });
});
