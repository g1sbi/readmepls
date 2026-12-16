import { describe, expect, it } from "vitest";
import { MAX_REPLY_CHARS, parseTagReply } from "./prompt.js";

const json = '{"tags":["fluids"],"summary":"About flow."}';
const expected = { tags: ["fluids"], summary: "About flow." };

describe("parseTagReply", () => {
  it("parses plain JSON", () => {
    expect(parseTagReply(json)).toEqual(expected);
  });

  it("parses JSON wrapped in a Markdown code fence", () => {
    expect(parseTagReply("```json\n" + json + "\n```")).toEqual(expected);
    expect(parseTagReply("```\n" + json + "\n```")).toEqual(expected);
  });

  it("drops a leading <think> block from reasoning models", () => {
    expect(parseTagReply("<think>Let me see.\nOk.</think>\n" + json)).toEqual(
      expected,
    );
  });

  it("handles a <think> block followed by a fenced reply", () => {
    expect(
      parseTagReply("<think>hmm</think>\n```json\n" + json + "\n```"),
    ).toEqual(expected);
  });

  it("throws on text that isn't JSON", () => {
    expect(() => parseTagReply("not json")).toThrow();
  });

  it("throws on JSON with the wrong shape", () => {
    expect(() => parseTagReply('{"tags":"x"}')).toThrow();
  });

  it("rejects an oversized reply before any parsing", () => {
    expect(() => parseTagReply(" ".repeat(MAX_REPLY_CHARS + 1) + json)).toThrow(
      /too long/,
    );
  });

  it("stays fast on a long reply made of fence-like noise", () => {
    const noisy = "```" + " \n".repeat(Math.floor(MAX_REPLY_CHARS / 3) - 4);
    const start = performance.now();
    expect(() => parseTagReply(noisy)).toThrow();
    expect(performance.now() - start).toBeLessThan(100);
  });
});
