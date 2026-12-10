import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import Page from "./+page.svelte";
import { page } from "../../__mocks__/app-stores.js";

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

describe("login page — labels and copy", () => {
  it("binds visible labels to the inputs", () => {
    render(Page, { props: { data: { ...layout, locked: false } } });
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("uses sentence-case submit and switch copy", async () => {
    render(Page, { props: { data: { ...layout, locked: false } } });
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole("button", { name: "Need an account? Sign up" }),
    );
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Have an account? Sign in" }),
    ).toBeInTheDocument();
  });
});

describe("login page - ?mode=signup", () => {
  const at = (search: string) =>
    page.update((p) => ({
      ...p,
      url: new URL(`http://localhost/login${search}`),
    }));

  it("opens in sign-up mode", () => {
    at("?mode=signup");
    render(Page, { props: { data: { ...layout, locked: false } } });
    expect(
      screen.getByRole("button", { name: "Create account" }),
    ).toBeInTheDocument();
    at("");
  });

  it("stays in sign-in mode when the instance is locked", () => {
    at("?mode=signup");
    render(Page, { props: { data: { ...layout, locked: true } } });
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    at("");
  });
});
