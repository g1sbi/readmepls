import { describe, it, expect } from "vitest";
import { render } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { ScrollArea } from "./index.js";

const body = createRawSnippet(() => ({ render: () => "<p>Body</p>" }));

describe("ScrollArea", () => {
  it("passes viewportClass to the viewport, so callers can cap its height", () => {
    const { container } = render(ScrollArea, {
      props: { viewportClass: "max-h-[70dvh]", children: body },
    });
    const vp = container.querySelector("[data-slot='scroll-area-viewport']");
    expect(vp?.className).toContain("max-h-[70dvh]");
    expect(vp?.textContent).toBe("Body");
  });

  // As a grid or flex item the root would otherwise default to min-width:
  // auto and grow to its widest unbreakable child (a long URL), pushing its
  // content past a dialog's edge.
  // Sheets, sidebars and the palette bound their height through a flex column
  // (often with only a max-height), where a percentage-height viewport can't
  // resolve. `fill` joins that flex chain instead.
  it("fill makes root and viewport shrinkable flex items", () => {
    const { container } = render(ScrollArea, {
      props: { fill: true, children: body },
    });
    const root = container.querySelector("[data-slot='scroll-area']")!;
    const vp = container.querySelector("[data-slot='scroll-area-viewport']")!;
    for (const c of ["flex", "min-h-0", "flex-1", "flex-col"])
      expect(root.classList).toContain(c);
    for (const c of ["min-h-0", "flex-1", "h-auto"])
      expect(vp.classList).toContain(c);
    expect(vp.classList).not.toContain("size-full");
  });

  it("can shrink below its content's width", () => {
    const { container } = render(ScrollArea, { props: { children: body } });
    const root = container.querySelector("[data-slot='scroll-area']");
    expect(root?.className).toMatch(/(^|\s)min-w-0(\s|$)/);
  });
});
