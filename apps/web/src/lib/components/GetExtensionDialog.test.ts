import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import GetExtensionDialog from "./GetExtensionDialog.svelte";

describe("GetExtensionDialog", () => {
  it("shows the pitch and a store CTA when open", () => {
    render(GetExtensionDialog, { open: true });

    expect(
      screen.getByText(/^Save any page to your library/),
    ).toBeInTheDocument();

    const cta = screen.getByRole("link", { name: "Get the Chrome extension" });
    expect(cta).toHaveAttribute(
      "href",
      "https://chromewebstore.google.com/detail/cjnlkadkjleamnkjehbnblnblcappaje",
    );
    expect(cta).toHaveAttribute("target", "_blank");
    expect(cta).toHaveAttribute("rel", "noopener");
  });

  it("titles the dialog in sentence case", () => {
    render(GetExtensionDialog, { open: true });
    expect(
      screen.getByRole("dialog", { name: "Get the readmepls extension" }),
    ).toBeInTheDocument();
  });

  it("has no dismiss button in the body (X-to-close only)", () => {
    render(GetExtensionDialog, { open: true });
    expect(
      screen.queryByRole("button", { name: /maybe later/i }),
    ).not.toBeInTheDocument();
  });

  // A content script never reaches a tab that was already open, so this page
  // can't see an extension installed since it loaded.
  it("tells someone who just installed it to reload", () => {
    render(GetExtensionDialog, { open: true });
    expect(screen.getByText(/Just installed it\?/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Reload this page" }),
    ).toBeInTheDocument();
  });

  it("has no private <style> block", () => {
    const src = readFileSync(
      resolve(import.meta.dirname, "GetExtensionDialog.svelte"),
      "utf8",
    );
    expect(src).not.toMatch(/<style/);
  });
});
