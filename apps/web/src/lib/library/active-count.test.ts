import { describe, it, expect } from "vitest";
import { LibraryParams } from "@readmepls/types";
import { activeFilterCount } from "./active-count.js";

const base = LibraryParams.parse({});

describe("activeFilterCount", () => {
  it("is zero with no filters, and the search query doesn't count", () => {
    expect(activeFilterCount(base)).toBe(0);
    expect(activeFilterCount({ ...base, q: "rust" })).toBe(0);
  });

  it("counts each value in every array filter", () => {
    expect(
      activeFilterCount({
        ...base,
        read: ["unread", "reading"],
        time: ["quick"],
        tag: ["t1", "t2", "t3"],
        collection: ["c1"],
        source: ["s1"],
        lang: ["en"],
        author: ["Ada"],
        has: ["highlights", "notes"],
        attention: ["failed"],
      }),
    ).toBe(13);
  });

  it("counts favourite sources as one", () => {
    expect(activeFilterCount({ ...base, favsrc: true })).toBe(1);
  });

  it("counts a saved or published date preset as one each", () => {
    expect(activeFilterCount({ ...base, saved: "week" })).toBe(1);
    expect(activeFilterCount({ ...base, published: "year" })).toBe(1);
    expect(
      activeFilterCount({
        ...base,
        saved: "today",
        published: "older",
        favsrc: true,
        tag: ["t1"],
      }),
    ).toBe(4);
  });
});
