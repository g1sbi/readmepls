import { describe, it, expect } from "vitest";
import { render } from "@testing-library/svelte";
import CommandHost from "./CommandHost.test.svelte";

const wrapper = (c: HTMLElement) =>
  c.querySelector('[data-slot="command-input-wrapper"]')!;

describe("command primitives", () => {
  it("keeps the pill search by default", () => {
    const { container } = render(CommandHost, {});
    expect(wrapper(container).getAttribute("data-variant")).toBe("pill");
  });

  it("draws the search as a top bar when asked", () => {
    const { container } = render(CommandHost, { variant: "bar" });
    expect(wrapper(container).getAttribute("data-variant")).toBe("bar");
    expect(wrapper(container).className).toContain("border-b");
  });

  it("can drop the trailing check from an item", () => {
    const { container } = render(CommandHost, { indicator: false });
    expect(container.querySelector(".cn-command-item-indicator")).toBeNull();
  });

  it("keeps the trailing check by default", () => {
    const { container } = render(CommandHost, {});
    expect(
      container.querySelector(".cn-command-item-indicator"),
    ).not.toBeNull();
  });
});
