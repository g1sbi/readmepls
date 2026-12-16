import { describe, it, expect } from "vitest";
import { view, type PageInfo } from "./view.js";

const ctx = { instanceHost: "app.readmepls.com" };
const page: PageInfo = {
  title: "Navier–Stokes equations",
  url: "https://en.wikipedia.org/wiki/Navier–Stokes_equations",
};

describe("view", () => {
  it("booting shows a skeleton and no footer", () => {
    const v = view({ kind: "booting" }, ctx);
    expect(v.layout).toBe("skeleton");
    expect(v.footer).toBe(false);
  });

  it("signed out asks to sign in and links to signup", () => {
    const v = view({ kind: "signedOut" }, ctx);
    expect(v.layout).toBe("signin");
    expect(v.heading).toBe("Sign in to save pages");
    expect(v.sub).toBe("Use your readmepls account.");
    expect(v.button).toEqual({
      label: "Sign in",
      variant: "ink",
      disabled: false,
      action: "signIn",
    });
    expect(v.link).toEqual({
      label: "No account? Create one",
      action: "openApp",
      muted: true,
    });
    expect(v.footer).toBe(false);
  });

  it("an expired session explains why the form is back", () => {
    const v = view({ kind: "signedOut", note: "expired" }, ctx);
    expect(v.sub).toBe("You were signed out. Sign in again to save this page.");
  });

  it("signing in shows a busy, disabled button", () => {
    const v = view({ kind: "signingIn" }, ctx);
    expect(v.button).toMatchObject({
      label: "Signing in…",
      variant: "busy",
      disabled: true,
    });
  });

  it("a failed sign-in flags the form and keeps the button live", () => {
    const v = view({ kind: "signInFailed" }, ctx);
    expect(v.message).toEqual({
      text: "Wrong email or password.",
      tone: "danger",
    });
    expect(v.formError).toBe(true);
    expect(v.button).toMatchObject({ label: "Sign in", disabled: false });
  });

  it("ready on a web page offers Save page with the Enter hint", () => {
    const v = view({ kind: "ready", page }, ctx);
    expect(v.layout).toBe("page");
    expect(v.button).toEqual({
      label: "Save page",
      variant: "ink",
      disabled: false,
      action: "save",
      kbd: "↵",
    });
    expect(v.page).toMatchObject({
      title: "Navier–Stokes equations",
      host: "en.wikipedia.org",
      fallbackLetter: "E",
    });
    expect(v.footer).toBe(true);
  });

  it("ready on a browser page can't save", () => {
    const v = view(
      { kind: "ready", page: { title: "New Tab", url: "chrome://newtab/" } },
      ctx,
    );
    expect(v.button).toEqual({
      label: "Can't save this page",
      variant: "off",
      disabled: true,
    });
    expect(v.message).toEqual({
      text: "Only web pages (http and https) can be saved.",
      tone: "muted",
    });
    expect(v.page?.host).toBe("chrome://newtab");
  });

  it("an untitled page shows its url as the title", () => {
    const v = view({ kind: "ready", page: { ...page, title: "" } }, ctx);
    expect(v.page?.title).toBe(page.url);
  });

  it("saving shows a busy, disabled button", () => {
    const v = view({ kind: "saving", page }, ctx);
    expect(v.button).toMatchObject({
      label: "Saving…",
      variant: "busy",
      disabled: true,
    });
  });

  it("saved marks the button and offers to open the article", () => {
    const v = view(
      { kind: "saved", page, articleId: "a1", already: false },
      ctx,
    );
    expect(v.button).toEqual({
      label: "Saved to your library ✓",
      variant: "marked",
      disabled: true,
    });
    expect(v.link).toEqual({
      label: "Open in readmepls →",
      action: "openArticle",
    });
  });

  it("already saved says so", () => {
    const v = view(
      { kind: "saved", page, articleId: "a1", already: true },
      ctx,
    );
    expect(v.button.label).toBe("Already in your library ✓");
  });

  it("offline offers a retry", () => {
    const v = view({ kind: "failed", page, reason: "offline" }, ctx);
    expect(v.message).toEqual({
      text: "You're offline. Nothing was saved.",
      tone: "warn",
    });
    expect(v.button).toMatchObject({ label: "Try again", action: "save" });
  });

  it("a failed save offers a retry", () => {
    const v = view({ kind: "failed", page, reason: "error" }, ctx);
    expect(v.message).toEqual({
      text: "Couldn't save this page.",
      tone: "danger",
    });
    expect(v.button).toMatchObject({ label: "Try again", action: "save" });
  });

  it("unverified sends the user to the app", () => {
    const v = view({ kind: "unverified", page }, ctx);
    expect(v.message).toEqual({
      text: "Verify your email to start saving. We sent you a link.",
      tone: "warn",
    });
    expect(v.button).toMatchObject({
      label: "Open readmepls",
      action: "openApp",
    });
  });

  it("an unreachable instance points at settings", () => {
    const v = view({ kind: "unreachable", host: "app.readmepls.com" }, ctx);
    expect(v.layout).toBe("notice");
    expect(v.heading).toBe("Can't reach app.readmepls.com");
    expect(v.sub).toBe(
      "Check your connection, or point the extension at your own server.",
    );
    expect(v.button).toMatchObject({
      label: "Open settings",
      action: "openOptions",
    });
    expect(v.link).toEqual({
      label: "Try again",
      action: "retryBoot",
      muted: true,
    });
    expect(v.footer).toBe(false);
  });

  it("names a page Chrome hides the url of, and can't save it", () => {
    // With only activeTab, Chrome gives no url or title for chrome:// pages
    // and the Web Store.
    const v = view({ kind: "ready", page: { title: "", url: "" } }, ctx);
    expect(v.page).toMatchObject({
      title: "This page",
      host: "",
      fallbackLetter: "·",
    });
    expect(v.button).toMatchObject({
      label: "Can't save this page",
      disabled: true,
    });
  });
});
