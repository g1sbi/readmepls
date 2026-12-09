import { describe, it, expect } from "vitest";
import { jobRunsAi } from "./job-runs-ai.js";

describe("jobRunsAi", () => {
  it("is true only for a job flagged ai: true", () => {
    expect(jobRunsAi({ id: "j1", ai: true })).toBe(true);
  });

  it.each([
    ["false", { ai: false }],
    ["missing", {}],
    ["a string", { ai: "true" }],
    ["a number", { ai: 1 }],
    ["not an object", null],
  ])("is false when the flag is %s", (_label, raw) => {
    expect(jobRunsAi(raw)).toBe(false);
  });
});
