import { describe, it, expect } from "vitest";
import { cardTags } from "./card-tags.js";

describe("cardTags", () => {
  it("puts manual tags first, then AI tags for Pro", () => {
    expect(cardTags(["optics"], ["physics", "waves"], true)).toEqual([
      "optics",
      "physics",
      "waves",
    ]);
  });
  it("hides AI tags from standard tier", () => {
    expect(cardTags(["optics"], ["physics"], false)).toEqual(["optics"]);
  });
  it("merges a manual and an AI tag with the same slug, keeping the manual spelling", () => {
    expect(cardTags(["Optics"], ["optics", "light"], true)).toEqual([
      "Optics",
      "light",
    ]);
  });
  it("drops blank names", () => {
    expect(cardTags([" ", "optics"], ["", "light"], true)).toEqual([
      "optics",
      "light",
    ]);
  });
});
