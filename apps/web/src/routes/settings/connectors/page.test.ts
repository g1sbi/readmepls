import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/svelte";
import "@testing-library/jest-dom/vitest";
import Page from "./+page.svelte";

describe("connectors settings page", () => {
  it("titles the page Connectors in the shared page header", () => {
    const { getByRole } = render(Page);
    expect(
      getByRole("heading", { level: 1, name: "Connectors" }),
    ).toBeInTheDocument();
    expect(getByRole("button", { name: "Save a link" })).toBeInTheDocument();
  });

  it("lists markdown as active with an export link", () => {
    const { getByText, getByRole } = render(Page);
    expect(getByText(/markdown/i)).toBeInTheDocument();
    const link = getByRole("link", { name: "Export library" });
    expect(link).toHaveAttribute("href", "/api/export?scope=library");
  });

  it("shows notion and obsidian as coming soon", () => {
    const { getAllByText } = render(Page);
    expect(getAllByText("Coming soon").length).toBeGreaterThanOrEqual(2);
  });

  it("has no private <style> block", () => {
    const src = readFileSync(
      resolve(import.meta.dirname, "+page.svelte"),
      "utf8",
    );
    expect(src).not.toMatch(/<style/);
  });
});
