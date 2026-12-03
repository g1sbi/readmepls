import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/svelte";
import TagPicker from "./TagPicker.svelte";

const optics = { id: "t1", name: "optics", count: 4 };
const fluid = { id: "t3", name: "fluid dynamics", count: 12 };
const history = { id: "t6", name: "history", count: 9 };

const props = (over: Record<string, unknown> = {}) => ({
  onArticle: [optics],
  all: [optics, fluid, history],
  loading: false,
  error: null,
  variant: "popover" as const,
  onToggle: vi.fn(),
  onCreate: vi.fn(),
  ...over,
});
const search = () => screen.getByRole("combobox");

describe("TagPicker", () => {
  it("groups the article's tags first, then the rest by count", () => {
    render(TagPicker, props());
    const on = screen.getByRole("group", { name: "On this article" });
    const rest = screen.getByRole("group", { name: "Your tags" });
    expect(
      within(on)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual([expect.stringContaining("optics")]);
    expect(
      within(rest)
        .getAllByRole("option")
        .map((o) => o.textContent?.trim()),
    ).toEqual([
      expect.stringContaining("fluid dynamics"),
      expect.stringContaining("history"),
    ]);
  });

  it("shows each tag's count", () => {
    render(TagPicker, props());
    const row = screen.getByRole("option", { name: /fluid dynamics/ });
    expect(row).toHaveTextContent("12");
  });

  it("marks the article's tags as checked", () => {
    render(TagPicker, props());
    expect(screen.getByRole("option", { name: /optics/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("option", { name: /history/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("toggles a tag on click", async () => {
    const onToggle = vi.fn();
    render(TagPicker, props({ onToggle }));
    await fireEvent.click(screen.getByRole("option", { name: /history/ }));
    expect(onToggle).toHaveBeenCalledWith(history, true);
    await fireEvent.click(screen.getByRole("option", { name: /optics/ }));
    expect(onToggle).toHaveBeenCalledWith(optics, false);
  });

  it("offers Create for a new name and creates on Enter", async () => {
    const onCreate = vi.fn();
    render(TagPicker, props({ onCreate }));
    await fireEvent.input(search(), { target: { value: "flu" } });
    expect(
      screen.getByRole("option", { name: /Create flu/ }),
    ).toBeInTheDocument();
    await fireEvent.keyDown(search(), { key: "Enter" });
    expect(onCreate).toHaveBeenCalledWith("flu");
  });

  it("ticks the exact match on Enter instead of creating", async () => {
    const onToggle = vi.fn();
    const onCreate = vi.fn();
    render(TagPicker, props({ onToggle, onCreate }));
    await fireEvent.input(search(), { target: { value: "History" } });
    expect(screen.queryByRole("option", { name: /Create/ })).toBeNull();
    await fireEvent.keyDown(search(), { key: "Enter" });
    expect(onToggle).toHaveBeenCalledWith(history, true);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("clears the search after creating", async () => {
    render(TagPicker, props());
    await fireEvent.input(search(), { target: { value: "flu" } });
    await fireEvent.click(screen.getByRole("option", { name: /Create flu/ }));
    expect(search()).toHaveValue("");
  });

  it("invites a first tag when there are none", () => {
    render(TagPicker, props({ onArticle: [], all: [] }));
    expect(search()).toHaveAttribute("placeholder", "Create your first tag");
  });

  it("shows the save error", () => {
    render(TagPicker, props({ error: "Couldn't save that tag. Try again." }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't save that tag. Try again.",
    );
  });

  it("shows a skeleton while loading, with the search still usable", () => {
    const { container } = render(TagPicker, props({ loading: true, all: [] }));
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull();
    expect(search()).not.toBeDisabled();
  });

  it("uses the bar search in a popover and the pill in a sheet", () => {
    const { container, unmount } = render(TagPicker, props());
    expect(
      container.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "bar");
    unmount();
    const sheet = render(TagPicker, props({ variant: "sheet" }));
    expect(
      sheet.container.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "pill");
  });

  it("focuses the search on mount", () => {
    render(TagPicker, props());
    expect(search()).toHaveFocus();
  });

  describe("Enter", () => {
    it("does nothing on an empty query", async () => {
      const onToggle = vi.fn();
      const onCreate = vi.fn();
      render(TagPicker, props({ onToggle, onCreate }));
      await fireEvent.keyDown(search(), { key: "Enter" });
      await new Promise((r) => setTimeout(r, 50));
      expect(onToggle).not.toHaveBeenCalled();
      expect(onCreate).not.toHaveBeenCalled();
    });

    it("does nothing for a query with no slug", async () => {
      const onToggle = vi.fn();
      const onCreate = vi.fn();
      render(TagPicker, props({ onToggle, onCreate }));
      await fireEvent.input(search(), { target: { value: "!!!" } });
      await fireEvent.keyDown(search(), { key: "Enter" });
      await new Promise((r) => setTimeout(r, 50));
      expect(onToggle).not.toHaveBeenCalled();
      expect(onCreate).not.toHaveBeenCalled();
    });

    it("does nothing while loading", async () => {
      const onToggle = vi.fn();
      const onCreate = vi.fn();
      render(TagPicker, props({ loading: true, all: [], onToggle, onCreate }));
      await fireEvent.input(search(), { target: { value: "history" } });
      await fireEvent.keyDown(search(), { key: "Enter" });
      await new Promise((r) => setTimeout(r, 50));
      expect(onToggle).not.toHaveBeenCalled();
      expect(onCreate).not.toHaveBeenCalled();
    });

    it("does nothing while composing", async () => {
      const onCreate = vi.fn();
      render(TagPicker, props({ onCreate }));
      await fireEvent.input(search(), { target: { value: "flu" } });
      await fireEvent.keyDown(search(), { key: "Enter", isComposing: true });
      expect(onCreate).not.toHaveBeenCalled();
    });

    it("goes to the arrowed-to row once the user navigates", async () => {
      const onToggle = vi.fn();
      const onCreate = vi.fn();
      render(TagPicker, props({ onToggle, onCreate }));
      await fireEvent.input(search(), { target: { value: "i" } });
      await new Promise((r) => setTimeout(r, 50));
      // rows: fluid dynamics, history, Create i (preferred). Arrow up once.
      await fireEvent.keyDown(search(), { key: "ArrowUp" });
      await new Promise((r) => setTimeout(r, 50));
      await fireEvent.keyDown(search(), { key: "Enter" });
      expect(onCreate).not.toHaveBeenCalled();
      expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it("leaves an already-ticked exact match alone", async () => {
      const onToggle = vi.fn();
      render(TagPicker, props({ onToggle }));
      await fireEvent.input(search(), { target: { value: "optics" } });
      await fireEvent.keyDown(search(), { key: "Enter" });
      await new Promise((r) => setTimeout(r, 50));
      expect(onToggle).not.toHaveBeenCalled();
    });
  });

  it("only pulls the separator outward in the popover", () => {
    const src = readFileSync(join(__dirname, "TagPicker.svelte"), "utf8");
    const rules = [...src.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , b]) =>
      /margin[^:]*:[^;]*-\d+px/.test(b ?? ""),
    );
    expect(rules.length).toBeGreaterThan(0);
    for (const [, sel] of rules)
      expect(sel).toContain('[data-variant="popover"]');
  });
});
