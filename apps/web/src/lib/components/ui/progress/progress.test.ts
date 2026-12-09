import { describe, it, expect } from "vitest";
import { render } from "@testing-library/svelte";
import { Progress } from "./index.js";

function parts(container: HTMLElement) {
  return {
    root: container.querySelector('[data-slot="progress"]') as HTMLElement,
    indicator: container.querySelector(
      '[data-slot="progress-indicator"]',
    ) as HTMLElement,
  };
}

describe("Progress", () => {
  it("fills the indicator to value (0-1) as a percentage", () => {
    const { container } = render(Progress, {
      props: { variant: "line", value: 0.4 },
    });
    const { root, indicator } = parts(container);
    expect(root.getAttribute("data-state")).toBe("loading");
    expect(indicator.getAttribute("style")).toContain("translateX(-60%)");
  });

  it("is indeterminate when value is null", () => {
    const { container } = render(Progress, {
      props: { variant: "line", value: null },
    });
    const { root, indicator } = parts(container);
    expect(root.getAttribute("data-state")).toBe("indeterminate");
    expect(indicator.className).toContain("progress-sweep");
  });

  it("line variant uses marker on a sunken track and stops under reduced motion", () => {
    const { container } = render(Progress, {
      props: { variant: "line", value: null },
    });
    const { root, indicator } = parts(container);
    expect(root.className).toContain("bg-secondary");
    expect(root.className).toContain("h-[3px]");
    expect(indicator.className).toContain("bg-marker");
    expect(indicator.className).toContain("motion-reduce:animate-none");
  });

  it("clamps values above 1 to a full bar", () => {
    const { container } = render(Progress, {
      props: { variant: "line", value: 1.2 },
    });
    const { indicator } = parts(container);
    expect(indicator.getAttribute("style")).toContain("translateX(-0%)");
  });

  it("clamps values below 0 to an empty bar", () => {
    const { container } = render(Progress, {
      props: { variant: "line", value: -0.1 },
    });
    const { indicator } = parts(container);
    expect(indicator.getAttribute("style")).toContain("translateX(-100%)");
  });

  it("tones the indicator with warning and danger tokens", () => {
    const warn = parts(
      render(Progress, {
        props: { variant: "line", value: 0.8, tone: "warning" },
      }).container,
    );
    expect(warn.indicator.className).toContain("bg-warning");
    const danger = parts(
      render(Progress, { props: { variant: "line", value: 1, tone: "danger" } })
        .container,
    );
    expect(danger.indicator.className).toContain("bg-destructive");
  });
});
