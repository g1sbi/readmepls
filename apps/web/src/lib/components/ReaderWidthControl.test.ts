import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import ReaderWidthControl from "./ReaderWidthControl.svelte";

describe("ReaderWidthControl", () => {
  it("shows the current width as pressed and reports a new choice", async () => {
    const onChange = vi.fn();
    render(ReaderWidthControl, { value: "standard", onChange });
    const group = screen.getByRole("group", { name: "Text width" });
    expect(group).toHaveTextContent(/Narrow\s*Standard\s*Wide/);
    expect(screen.getByRole("button", { name: "Standard" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Wide" }));
    expect(onChange).toHaveBeenCalledWith("wide");
  });
});
