import { describe, it, expect } from "vitest";
import { greetingWord, helloLine, statsLine, pickWhy, pbDate } from "./copy.js";

const at = (h: number) => new Date(2026, 5, 1, h, 0, 0);

describe("greetingWord", () => {
  it.each([
    [5, "Morning"],
    [11, "Morning"],
    [12, "Afternoon"],
    [17, "Afternoon"],
    [18, "Evening"],
    [23, "Evening"],
    [0, "Evening"],
    [4, "Evening"],
  ])("hour %i -> %s", (h, word) => {
    expect(greetingWord(at(h))).toBe(word);
  });
});

describe("helloLine", () => {
  it("handles zero", () => {
    expect(helloLine(0)).toEqual({
      lead: "",
      marked: "Your reading pile",
      tail: " starts here.",
    });
  });
  it("handles one", () => {
    expect(helloLine(1)).toEqual({
      lead: "",
      marked: "One read",
      tail: " in progress.",
    });
  });
  it("spells out 2-9", () => {
    expect(helloLine(2)).toEqual({
      lead: "",
      marked: "Two reads",
      tail: " in progress.",
    });
    expect(helloLine(9).marked).toBe("Nine reads");
  });
  it("uses digits from 10", () => {
    expect(helloLine(10).marked).toBe("10 reads");
    expect(helloLine(42).marked).toBe("42 reads");
  });
});

describe("statsLine", () => {
  it("covers the cases", () => {
    expect(statsLine(1, 10)).toBe("1 new since yesterday · 10 saved");
    expect(statsLine(0, 10)).toBe("10 saved");
    expect(statsLine(0, 0)).toBe("Nothing saved yet");
  });
});

describe("pickWhy", () => {
  const now = new Date("2026-06-30T12:00:00Z");
  const ago = (days: number) =>
    new Date(now.getTime() - days * 86_400_000).toISOString();
  it("buckets by age", () => {
    expect(pickWhy(ago(0.5), now)).toBe("Saved today, never opened.");
    expect(pickWhy(ago(1), now)).toBe("Saved yesterday, never opened.");
    expect(pickWhy(ago(2), now)).toBe("Saved 2 days ago, never opened.");
    expect(pickWhy(ago(13), now)).toBe("Saved 13 days ago, never opened.");
    expect(pickWhy(ago(14), now)).toBe("Saved 2 weeks ago, never opened.");
    expect(pickWhy(ago(56), now)).toBe("Saved 8 weeks ago, never opened.");
    expect(pickWhy(ago(60), now)).toBe("Saved 2 months ago, never opened.");
    expect(pickWhy(ago(330), now)).toBe("Saved 11 months ago, never opened.");
    expect(pickWhy(ago(400), now)).toBe("Saved over a year ago, never opened.");
  });
  it("accepts PocketBase date strings", () => {
    expect(pickWhy("2026-06-30 11:00:00.000Z", now)).toBe(
      "Saved today, never opened.",
    );
  });
});

describe("pbDate", () => {
  it("formats for PocketBase filters", () => {
    expect(pbDate(new Date("2026-06-30T12:00:00.000Z"))).toBe(
      "2026-06-30 12:00:00.000Z",
    );
  });
});
