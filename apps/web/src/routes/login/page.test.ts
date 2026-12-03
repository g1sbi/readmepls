import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/svelte";
import Page from "./+page.svelte";

// Layout data every page receives from the root +layout.server load.
const layout = { collections: [], tier: null, selfHosted: false };

describe("login page — single-account lock", () => {
  it("shows the sign-up toggle when unlocked", () => {
    render(Page, { props: { data: { ...layout, locked: false } } });
    expect(
      screen.getByRole("button", { name: /need an account\? sign up/i }),
    ).toBeInTheDocument();
  });

  it("hides the sign-up toggle and shows a note when locked", () => {
    render(Page, { props: { data: { ...layout, locked: true } } });
    expect(
      screen.queryByRole("button", { name: /need an account\? sign up/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/locked to one account/i)).toBeInTheDocument();
  });
});
