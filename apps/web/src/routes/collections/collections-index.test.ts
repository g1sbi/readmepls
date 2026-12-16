import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";
import { invalidateAll } from "$app/navigation";

const { createCollection } = vi.hoisted(() => ({ createCollection: vi.fn() }));
vi.mock("$lib/pb.js", () => ({ browserPb: () => ({}) }));
vi.mock("$lib/collections/actions.js", () => ({ createCollection }));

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
        "No collections yet. Group articles on a theme to find them fast.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "library" })).toBeNull();
  });

  it("creates a collection from the page itself", async () => {
    createCollection.mockResolvedValue({ ok: true });
    render(Collections, { data: { collections: [] } } as never);
    await fireEvent.click(
      screen.getByRole("button", { name: "New collection" }),
    );
    await fireEvent.input(await screen.findByLabelText("Name"), {
      target: { value: "Space" },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(createCollection).toHaveBeenCalledWith(expect.anything(), "Space");
    await waitFor(() => expect(invalidateAll).toHaveBeenCalled());
  });

  it("has no private <style> block", () => {
    const src = readFileSync(
      resolve(import.meta.dirname, "+page.svelte"),
      "utf8",
    );
    expect(src).not.toMatch(/<style/);
  });
});
