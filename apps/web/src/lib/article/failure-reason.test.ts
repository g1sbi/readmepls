import { describe, it, expect } from "vitest";
import { displayReason } from "./failure-reason.js";

describe("displayReason", () => {
  it("sentence-cases a worker reason and ends it with a full stop", () => {
    expect(displayReason("no readable content")).toBe("No readable content.");
    expect(displayReason("recovered from web archive")).toBe(
      "Recovered from web archive.",
    );
  });

  it("leaves a finished sentence alone", () => {
    expect(displayReason("The site blocked the request.")).toBe(
      "The site blocked the request.",
    );
    expect(displayReason("Why?")).toBe("Why?");
    expect(displayReason("Stop!")).toBe("Stop!");
  });

  it("trims surrounding space", () => {
    expect(displayReason("  no transcript ")).toBe("No transcript.");
  });

  it("gives null when there is nothing to show, so the caller's fallback applies", () => {
    expect(displayReason(null)).toBeNull();
    expect(displayReason(undefined)).toBeNull();
    expect(displayReason("")).toBeNull();
    expect(displayReason("   ")).toBeNull();
  });
});
