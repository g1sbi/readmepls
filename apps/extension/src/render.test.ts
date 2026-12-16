// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, mountPoints } from "./render.js";
import { view, type PageInfo } from "./view.js";

const ctx = { instanceHost: "app.readmepls.com" };
const page: PageInfo = {
  title: "Navier–Stokes equations",
  url: "https://en.wikipedia.org/wiki/Navier–Stokes_equations",
};
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

let root: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = "";
  root = document.createElement("div");
  root.innerHTML = mountPoints;
  document.body.append(root);
});

const btn = () => root.querySelector<HTMLButtonElement>("#body .btn")!;

describe("render", () => {
  it("renders the page title as text, never as markup", () => {
    const evil = "<img src=x onerror=alert(1)>";
    render(
      root,
      view({ kind: "ready", page: { ...page, title: evil } }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(root.querySelector(".pc-title")?.textContent).toBe(evil);
    expect(root.querySelector("img[src=x]")).toBeNull();
  });

  it("focuses the primary button", () => {
    render(root, view({ kind: "ready", page }, ctx), vi.fn(), ctx.instanceHost);
    expect(document.activeElement).toBe(btn());
  });

  it("focuses the email field on the sign-in form", () => {
    render(root, view({ kind: "signedOut" }, ctx), vi.fn(), ctx.instanceHost);
    expect(document.activeElement?.id).toBe("email");
  });

  it("draws the marker swipe on a saved button after two frames", async () => {
    render(
      root,
      view({ kind: "saved", page, articleId: "a1", already: false }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(btn().classList.contains("marker-inverse")).toBe(true);
    expect(btn().classList.contains("is-drawn")).toBe(false);
    await frame();
    await frame();
    expect(btn().classList.contains("is-drawn")).toBe(true);
  });

  it("keeps one live region across renders and fills it with the message", () => {
    render(root, view({ kind: "ready", page }, ctx), vi.fn(), ctx.instanceHost);
    const live = root.querySelector("#live");
    expect(live?.getAttribute("aria-live")).toBe("polite");
    render(
      root,
      view({ kind: "failed", page, reason: "offline" }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(root.querySelector("#live")).toBe(live);
    expect(live?.textContent).toBe("You're offline. Nothing was saved.");
    expect(live?.className).toContain("is-warn");
  });

  it("clicking the button reports its action", () => {
    const on = vi.fn();
    render(root, view({ kind: "ready", page }, ctx), on, ctx.instanceHost);
    btn().click();
    expect(on).toHaveBeenCalledWith("save");
  });

  it("submitting the sign-in form reports the typed credentials", () => {
    const on = vi.fn();
    render(root, view({ kind: "signedOut" }, ctx), on, ctx.instanceHost);
    root.querySelector<HTMLInputElement>("#email")!.value = "ada@example.com";
    root.querySelector<HTMLInputElement>("#password")!.value = "pw";
    root.querySelector("form")!.requestSubmit();
    expect(on).toHaveBeenCalledWith("signIn", {
      email: "ada@example.com",
      password: "pw",
    });
  });

  it("keeps typed credentials when the sign-in view re-renders", () => {
    render(root, view({ kind: "signedOut" }, ctx), vi.fn(), ctx.instanceHost);
    root.querySelector<HTMLInputElement>("#email")!.value = "ada@example.com";
    render(
      root,
      view({ kind: "signInFailed" }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(root.querySelector<HTMLInputElement>("#email")!.value).toBe(
      "ada@example.com",
    );
    expect(root.querySelector("#email")!.getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("shows the instance and Sign out in the footer only when signed in", () => {
    const on = vi.fn();
    render(root, view({ kind: "ready", page }, ctx), on, ctx.instanceHost);
    const foot = root.querySelector<HTMLElement>("#foot")!;
    expect(foot.hidden).toBe(false);
    expect(foot.textContent).toContain("app.readmepls.com");
    foot.querySelector<HTMLButtonElement>("button")!.click();
    expect(on).toHaveBeenCalledWith("signOut");

    render(root, view({ kind: "signedOut" }, ctx), on, ctx.instanceHost);
    expect(foot.hidden).toBe(true);
  });

  it("announces saving and saved, which live on the button", () => {
    render(
      root,
      view({ kind: "saving", page }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(root.querySelector("#live")?.textContent).toBe("Saving…");
    render(
      root,
      view({ kind: "saved", page, articleId: "a1", already: false }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(root.querySelector("#live")?.textContent).toBe(
      "Saved to your library ✓",
    );
  });

  it("moves focus to Open in readmepls after saving", () => {
    render(
      root,
      view({ kind: "saved", page, articleId: "a1", already: true }, ctx),
      vi.fn(),
      ctx.instanceHost,
    );
    expect(document.activeElement?.textContent).toBe("Open in readmepls →");
  });
});
