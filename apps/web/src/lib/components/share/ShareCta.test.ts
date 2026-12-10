import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import ShareCta from "./ShareCta.svelte";

describe("ShareCta", () => {
  it("pitches the app and links to sign-up", () => {
    render(ShareCta);
    expect(screen.getByText("Enjoying this?")).toBeInTheDocument();
    expect(screen.getByText("Save your own.").tagName).toBe("MARK");
    expect(
      screen.getByText(
        "readmepls saves any link, makes it readable, and keeps your highlights in one place.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute(
      "href",
      "/login?mode=signup",
    );
    expect(
      screen.getByText("No ads. Your library stays private."),
    ).toBeInTheDocument();
  });
});
