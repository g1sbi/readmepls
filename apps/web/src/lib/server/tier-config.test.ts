import { describe, it, expect, afterEach, vi } from "vitest";
import { tierConfig } from "./tier-config.js";

afterEach(() => vi.unstubAllEnvs());

describe("tierConfig", () => {
  it("is hosted with no provider by default", () => {
    vi.stubEnv("SELF_HOSTED", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "");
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
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "mock");
    expect(tierConfig().aiProviderConfigured).toBe(true);
  });
});
