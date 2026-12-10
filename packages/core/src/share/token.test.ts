import { describe, expect, it } from "vitest";
import { isShareToken, newShareToken } from "./token.js";

describe("share token", () => {
  it("is 24 chars and valid", () => {
    const t = newShareToken();
    expect(t).toHaveLength(24);
    expect(isShareToken(t)).toBe(true);
  });
  it("is unique across 1000 tokens", () => {
    expect(new Set(Array.from({ length: 1000 }, newShareToken)).size).toBe(
      1000,
    );
  });
  it("rejects malformed tokens", () => {
    expect(isShareToken("abc")).toBe(false);
    expect(isShareToken('a"||1=1')).toBe(false);
    expect(isShareToken("a".repeat(21) + " ")).toBe(false);
  });
});
