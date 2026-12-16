import { describe, expect, it } from "vitest";
import { parseTagReply } from "./prompt.js";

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
});
