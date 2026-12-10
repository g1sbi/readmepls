import { describe, it, expect } from "vitest";
import { markMatches } from "./mark-matches.js";

const hits = (text: string, query: string) =>
  markMatches(text, query)
    .filter((s) => s.hit)
    .map((s) => s.text);

describe("markMatches", () => {
  it("marks a term inside a longer word, ignoring case", () => {
    expect(hits("Rust Runtime notes", "run")).toEqual(["Run"]);
  });

  it("keeps the whole text across the segments", () => {
    const segs = markMatches("Rust runtime notes", "run notes");
    expect(segs.map((s) => s.text).join("")).toBe("Rust runtime notes");
    expect(segs.filter((s) => s.hit).map((s) => s.text)).toEqual([
      "run",
      "notes",
    ]);
  });

  it("ignores one-letter terms", () => {
    expect(hits("a cat", "a")).toEqual([]);
  });

  it("prefers the longest of overlapping terms", () => {
    expect(hits("runtime", "run runtime")).toEqual(["runtime"]);
  });

  it("treats regex characters literally", () => {
    expect(() =>
      markMatches("c++ (draft) a.b axb", "c++ (draft a.b"),
    ).not.toThrow();
    expect(hits("c++ (draft) a.b axb", "c++ (draft a.b")).toEqual([
      "c++",
      "(draft",
      "a.b",
    ]);
  });

  it("gives one plain segment for an empty query", () => {
    expect(markMatches("Rust", "  ")).toEqual([{ text: "Rust", hit: false }]);
  });
});
