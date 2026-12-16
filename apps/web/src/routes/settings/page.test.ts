import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";

import Page from "./+page.svelte";

const set = vi.fn();
const setWidth = vi.fn();
const context = new Map<string, unknown>([
  ["theme", { current: "light", mode: "light", set }],
  ["readerWidth", { current: "standard", set: setWidth }],
]);

describe("/settings", () => {
  beforeEach(() => {
    set.mockClear();
  });

  it("has Appearance, and Connectors sections", () => {
    render(Page, { context });
    for (const name of ["Appearance", "Connectors"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeInTheDocument();
    // The shared PageHeader (search + capture) owns the title.
    expect(
      screen.getByRole("button", { name: "Save a link" }),
    ).toBeInTheDocument();
  });

  it("choosing Dark calls the theme context set", async () => {
    render(Page, { context });
    await fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(set).toHaveBeenCalledWith("dark");
  });

  it("choosing Wide calls the reader width context set", async () => {
    render(Page, { context });
    await fireEvent.click(screen.getByRole("button", { name: "Wide" }));
    expect(setWidth).toHaveBeenCalledWith("wide");
  });

  it("links to connectors", () => {
    render(Page, { context });
    expect(
      screen.getByRole("link", { name: /export and connections/i }),
    ).toHaveAttribute("href", "/settings/connectors");
  });

  it("offers the browser extension inside Connectors", () => {
    render(Page, { context });
    const section = screen
      .getByRole("heading", { name: "Connectors" })
      .closest("section")!;
    expect(section).toHaveTextContent("Browser extension");
    expect(section).toContainElement(
      screen.getByRole("button", { name: /get the extension/i }),
    );
  });

  it("links to the profile and no longer hosts sign out", () => {
    render(Page, { context });
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile",
    );
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(screen.queryByText("me@example.com")).toBeNull();
  });
});
