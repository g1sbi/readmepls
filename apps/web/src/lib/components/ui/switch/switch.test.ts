import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import { Switch } from "./index.js";

describe("Switch", () => {
  // Preflight is excluded (see CLAUDE.md), so the track — a <button> — keeps
  // the UA's 1px 6px padding unless the primitive zeroes it, and the thumb
  // slides 6px past the track's right edge.
  it("zeroes the track's padding so the thumb stays inside", () => {
    render(Switch, { props: { "aria-label": "On" } });
    expect(screen.getByRole("switch", { name: "On" }).className).toMatch(
      /(^|\s)p-0(\s|$)/,
    );
  });

  // --input is the 12% hairline: an unchecked track in it, under a
  // bg-colored thumb, all but disappears. The sunken surface and a
  // card-colored thumb keep the off state legible.
  it("draws the unchecked track and thumb in contrasting surfaces", () => {
    render(Switch, { props: { "aria-label": "Off" } });
    const track = screen.getByRole("switch", { name: "Off" });
    expect(track.className).toContain("data-[state=unchecked]:bg-muted");
    expect(track.className).not.toMatch(/data-\[state=unchecked\]:bg-input/);
    const thumb = track.querySelector("[data-slot='switch-thumb']")!;
    expect(thumb.classList).toContain("bg-card");
  });

  it("styles the checked state from bits-ui's data-state attribute", () => {
    render(Switch, { props: { "aria-label": "On", checked: true } });
    const track = screen.getByRole("switch", { name: "On" });
    expect(track).toHaveAttribute("data-state", "checked");
    expect(track.className).toContain("data-[state=checked]:bg-primary");
  });
});
