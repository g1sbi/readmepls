import { describe, it, expect } from "vitest";
import { articleUrl, signupUrl, hostOf } from "./urls.js";

describe("articleUrl", () => {
  it("joins the instance and the article id without a double slash", () => {
    expect(articleUrl("https://x.test/", "a 1")).toBe(
      "https://x.test/read/a%201",
    );
  });

  it("keeps a self-host path prefix", () => {
    expect(articleUrl("https://x.test/rp/", "a1")).toBe(
      "https://x.test/rp/read/a1",
    );
  });
});

describe("signupUrl", () => {
  it("opens the login page in signup mode", () => {
    expect(signupUrl("https://x.test")).toBe(
      "https://x.test/login?mode=signup",
    );
    expect(signupUrl("https://x.test/")).toBe(
      "https://x.test/login?mode=signup",
    );
  });
});

describe("hostOf", () => {
  it("returns the hostname of a web page", () => {
    expect(hostOf("https://en.wikipedia.org/wiki/X")).toBe("en.wikipedia.org");
  });

  it("keeps the scheme for browser-internal pages", () => {
    expect(hostOf("chrome://newtab/")).toBe("chrome://newtab");
  });

  it("returns empty for something that isn't a url", () => {
    expect(hostOf("nope")).toBe("");
  });
});
