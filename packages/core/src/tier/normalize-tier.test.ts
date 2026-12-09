import { describe, it, expect } from "vitest";
import { normalizeTier } from "./normalize-tier.js";

describe("normalizeTier", () => {
  it("keeps pro", () => {
    expect(normalizeTier("pro")).toBe("pro");
  });
  it.each(["", undefined, "free", "standard", null, 1])(
    "falls back to standard for %s",
    (raw) => {
      expect(normalizeTier(raw)).toBe("standard");
    },
  );
});
