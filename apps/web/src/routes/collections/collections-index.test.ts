import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import Collections from "./+page.svelte";

describe("collections index", () => {
  it("titles the page Collections in the shared page header", () => {
    render(Collections, { data: { collections: [] } } as never);
    expect(
      screen.getByRole("heading", { level: 1, name: "Collections" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save a link" }),
    ).toBeInTheDocument();
  });

  it("renders a folder per collection with counts", () => {
    render(Collections, {
      data: {
        tier: null,
        selfHosted: false,
        collections: [
          { id: "c1", name: "recipes", slug: "recipes", count: 12 },
          { id: "c2", name: "work", slug: "work", count: 0 },
        ],
      },
    });
    expect(screen.getByRole("link", { name: /recipes/i })).toHaveAttribute(
      "href",
      "/collections/recipes",
    );
    expect(screen.getByRole("link", { name: /work/i })).toHaveAttribute(
      "href",
      "/collections/work",
    );
  });

  it("shows an empty state when there are no collections", () => {
    render(Collections, {
      data: { collections: [], tier: null, selfHosted: false },
    });
    expect(
      screen.getByText(
        "No collections yet. Create one with + next to Collections in the sidebar.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "library" })).toBeNull();
  });

  it("has no private <style> block", () => {
    const src = readFileSync(
      resolve(import.meta.dirname, "+page.svelte"),
      "utf8",
    );
    expect(src).not.toMatch(/<style/);
  });
});
