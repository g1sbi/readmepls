import { describe, it, expect } from "vitest";
import { HOME_MODULES } from "./registry.js";

describe("HOME_MODULES", () => {
  it("puts the pick in the feature slot and Continue reading beside it", () => {
    expect(HOME_MODULES.map((m) => [m.id, m.slot])).toEqual([
      ["pick", "feature"],
      ["continue", "side"],
    ]);
  });
});
