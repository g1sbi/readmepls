import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import HomeHello from "./HomeHello.svelte";

const at = (h: number) => new Date(2026, 10, 10, h, 0, 0);

describe("HomeHello", () => {
  it("greets by time of day and marks the fact", () => {
    const { container } = render(HomeHello, {
      now: at(9),
      stats: { inProgress: 2, newSinceYesterday: 1, savedTotal: 10 },
    });
    expect(screen.getByText(/Morning\./)).toBeInTheDocument();
    expect(container.querySelector(".marker")).toHaveTextContent("Two reads");
    expect(
      screen.getByText("1 new since yesterday · 10 saved"),
    ).toBeInTheDocument();
  });

  it("says the pile starts here for an empty library", () => {
    const { container } = render(HomeHello, {
      now: at(20),
      stats: { inProgress: 0, newSinceYesterday: 0, savedTotal: 0 },
    });
    expect(screen.getByText(/Evening\./)).toBeInTheDocument();
    expect(container.querySelector(".marker")).toHaveTextContent(
      "Your reading pile",
    );
    expect(screen.getByText("Nothing saved yet")).toBeInTheDocument();
  });

  // Until the stats arrive (or if they never do) the page can't know whether
  // the library is empty, so it claims nothing: the greeting word only.
  it("shows only the greeting word while the stats are unknown", () => {
    const { container } = render(HomeHello, { now: at(9), stats: null });
    expect(container.querySelector(".hello p")).toHaveTextContent(
      /^Morning\.$/,
    );
    expect(container.querySelector(".marker")).toBeNull();
    expect(screen.queryByText("Nothing saved yet")).toBeNull();
    // The stats line keeps its slot so nothing shifts when it fills in.
    expect(container.querySelector(".hello small")).toBeInTheDocument();
  });

  it("holds the greeting's line, without a word, until the time is known", () => {
    const { container } = render(HomeHello, { now: null, stats: null });
    const p = container.querySelector(".hello p");
    expect(p).toBeInTheDocument();
    expect(p).not.toHaveTextContent(/Morning|Afternoon|Evening/);
  });
});
