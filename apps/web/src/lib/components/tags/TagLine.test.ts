import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import TagLine from "./TagLine.svelte";

const trailing = createRawSnippet(() => ({
  render: () => `<button>Tag</button>`,
}));

describe("TagLine", () => {
  it("writes each tag as #name, with the # hidden from screen readers", () => {
    const { container } = render(TagLine, { names: ["optics", "turbulence"] });
    expect(container.textContent?.replace(/\s+/g, "")).toBe(
      "#optics#turbulence",
    );
    const hashes = container.querySelectorAll('[aria-hidden="true"]');
    expect([...hashes].map((h) => h.textContent)).toEqual(["#", "#"]);
  });

  it("collapses tags past max into +N", () => {
    render(TagLine, { names: ["a", "b", "c", "d", "e"], max: 3 });
    expect(screen.getByText("c")).toBeInTheDocument();
    expect(screen.queryByText("d")).toBeNull();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("renders a trailing trigger after the tags", () => {
    render(TagLine, { names: ["optics"], trailing });
    expect(screen.getByRole("button", { name: "Tag" })).toBeInTheDocument();
  });

  it("makes tags buttons when they open something", async () => {
    const onTagClick = vi.fn();
    render(TagLine, { names: ["optics"], onTagClick });
    await fireEvent.click(screen.getByRole("button", { name: "optics" }));
    expect(onTagClick).toHaveBeenCalled();
  });

  it("renders nothing with no tags and no trailing", () => {
    const { container } = render(TagLine, { names: [] });
    expect(container.querySelector('[data-slot="tag-line"]')).toBeNull();
  });
});
