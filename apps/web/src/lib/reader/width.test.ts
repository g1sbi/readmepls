import { describe, it, expect, beforeEach } from "vitest";
import { applyReaderWidth, resolveReaderWidth } from "./width.js";

beforeEach(() => {
  delete document.documentElement.dataset.readingWidth;
  localStorage.clear();
});

describe("resolveReaderWidth", () => {
  it("prefers the account, then this device, then standard", () => {
    expect(resolveReaderWidth("narrow", "wide")).toBe("wide");
    expect(resolveReaderWidth("narrow", null)).toBe("narrow");
    expect(resolveReaderWidth(null, undefined)).toBe("standard");
  });

  it("ignores values it doesn't know", () => {
    expect(resolveReaderWidth("65ch", "full")).toBe("standard");
  });
});

describe("applyReaderWidth", () => {
  it("marks the document and remembers the choice for the next first paint", () => {
    applyReaderWidth("wide");
    expect(document.documentElement.dataset.readingWidth).toBe("wide");
    expect(localStorage.getItem("reading-width")).toBe("wide");
  });
});
