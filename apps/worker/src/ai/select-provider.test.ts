import { describe, it, expect, vi } from "vitest";
import { selectAiProvider, type ProviderFactories } from "./select-provider.js";
import { MockAIProvider } from "./mock-provider.js";
import { NullAIProvider } from "./null-provider.js";
import type { AIProvider } from "./provider.js";

const fake: AIProvider = {
  tagAndSummarize: async () => ({ tags: [], summary: "" }),
};

function factories(): ProviderFactories & {
  makeClaude: ReturnType<typeof vi.fn>;
  makeOpenAICompatible: ReturnType<typeof vi.fn>;
  log: ReturnType<typeof vi.fn>;
} {
  return {
    makeClaude: vi.fn(() => fake),
    makeOpenAICompatible: vi.fn(() => fake),
    log: vi.fn(),
  };
}

describe("selectAiProvider", () => {
  it("returns MockAIProvider for AI_PROVIDER=mock without building a real provider", () => {
    const f = factories();
    expect(selectAiProvider({ AI_PROVIDER: "mock" }, f)).toBeInstanceOf(
      MockAIProvider,
    );
    expect(f.makeClaude).not.toHaveBeenCalled();
    expect(f.makeOpenAICompatible).not.toHaveBeenCalled();
  });

  it("builds Claude for an existing Anthropic-only install", () => {
    const f = factories();
    expect(selectAiProvider({ ANTHROPIC_API_KEY: "sk" }, f)).toBe(fake);
    expect(f.makeClaude).toHaveBeenCalledOnce();
    expect(f.makeClaude).toHaveBeenCalledWith({
      apiKey: "sk",
      model: "claude-haiku-4-5",
    });
  });

  it("builds the OpenAI-compatible provider for a named preset", () => {
    const f = factories();
    expect(selectAiProvider({ AI_PROVIDER: "groq", AI_API_KEY: "k" }, f)).toBe(
      fake,
    );
    expect(f.makeOpenAICompatible).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "openai-compatible", provider: "groq" }),
    );
  });

  it("returns NullAIProvider quietly when nothing is configured", () => {
    const f = factories();
    expect(selectAiProvider({}, f)).toBeInstanceOf(NullAIProvider);
    expect(f.log).not.toHaveBeenCalled();
  });

  it("logs why and turns AI off for unusable settings", () => {
    const f = factories();
    expect(selectAiProvider({ AI_PROVIDER: "custom" }, f)).toBeInstanceOf(
      NullAIProvider,
    );
    expect(f.log).toHaveBeenCalledOnce();
    expect(String(f.log.mock.calls[0]?.[0])).toContain("AI_BASE_URL");
  });
});
