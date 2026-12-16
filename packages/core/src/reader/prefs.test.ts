import { describe, it, expect } from "vitest";
import { withReaderDefaults } from "./prefs.js";

describe("withReaderDefaults", () => {
  it("returns the theme default for empty input", () => {
    expect(withReaderDefaults()).toEqual({
      theme: "system",
      width: "standard",
    });
  });

  it("keeps the theme and drops retired typography keys", () => {
    expect(
      withReaderDefaults({ theme: "dark", size: 20, font: "serif" }),
    ).toEqual({ theme: "dark", width: "standard" });
  });

  it("falls back to system for a legacy sepia theme", () => {
    expect(withReaderDefaults({ theme: "sepia" })).toEqual({
      theme: "system",
      width: "standard",
    });
  });

  it("keeps a known width and falls back to standard for an old or unknown one", () => {
    expect(withReaderDefaults({ theme: "dark", width: "wide" }).width).toBe(
      "wide",
    );
    expect(withReaderDefaults({ theme: "dark", width: 68 })).toEqual({
      theme: "dark",
      width: "standard",
    });
  });

  it("never throws on junk input", () => {
    expect(withReaderDefaults("junk")).toEqual({
      theme: "system",
      width: "standard",
    });
    expect(withReaderDefaults(null)).toEqual({
      theme: "system",
      width: "standard",
    });
  });
});
