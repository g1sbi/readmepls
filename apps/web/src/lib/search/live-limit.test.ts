import { describe, it, expect } from "vitest";
import { LIVE_ARTICLE_LIMIT, seeAllLabel } from "./live-limit.js";

describe("seeAllLabel", () => {
  it("counts exactly below the cap, and says + only at the cap", () => {
    expect(LIVE_ARTICLE_LIMIT).toBe(8);
    expect(seeAllLabel(0)).toBe("See all results");
    expect(seeAllLabel(3)).toBe("See all 3 results");
    expect(seeAllLabel(8)).toBe("See all 8+ results");
  });
});
