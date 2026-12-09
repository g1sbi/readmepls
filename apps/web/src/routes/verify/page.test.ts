import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";

const h = vi.hoisted(() => ({
  confirmVerification: vi.fn(async () => true),
  authRefresh: vi.fn(async () => ({})),
  requestVerification: vi.fn(async () => true),
  clear: vi.fn(),
  goto: vi.fn(async () => {}),
  isValid: true,
  email: "new@user.co",
}));

vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({
    authStore: {
      get isValid() {
        return h.isValid;
      },
      get model() {
        return { email: h.email };
      },
      clear: h.clear,
    },
    collection: () => ({
      confirmVerification: h.confirmVerification,
      authRefresh: h.authRefresh,
      requestVerification: h.requestVerification,
    }),
  }),
}));
vi.mock("$app/navigation", () => ({ goto: h.goto }));

import Page from "./+page.svelte";

beforeEach(() => {
  h.confirmVerification.mockClear();
  h.requestVerification.mockClear();
  h.goto.mockClear();
  h.confirmVerification.mockResolvedValue(true);
  h.isValid = true;
});

// Layout data every page receives from the root +layout.server load.
const layout = { collections: [], tier: null, selfHosted: false };

describe("/verify page", () => {
  it("has a sentence-case heading", () => {
    render(Page, { props: { data: { ...layout, token: null } } });
    expect(
      screen.getByRole("heading", { level: 1, name: "Check your email" }),
    ).toBeInTheDocument();
  });

  it("confirms a token then refreshes and redirects home", async () => {
    render(Page, { props: { data: { ...layout, token: "tok123" } } });
    await waitFor(() =>
      expect(h.confirmVerification).toHaveBeenCalledWith("tok123"),
    );
    await waitFor(() =>
      expect(h.goto).toHaveBeenCalledWith("/", { invalidateAll: true }),
    );
  });

  it("shows an error and resend option when the token is invalid", async () => {
    h.confirmVerification.mockRejectedValueOnce(new Error("expired"));
    render(Page, { props: { data: { ...layout, token: "bad" } } });
    expect(await screen.findByText(/expired/i)).toBeInTheDocument();
  });

  it("without a token, resend calls requestVerification with the current email", async () => {
    render(Page, { props: { data: { ...layout, token: null } } });
    await fireEvent.click(screen.getByRole("button", { name: "Resend email" }));
    expect(h.requestVerification).toHaveBeenCalledWith("new@user.co");
  });

  it("confirms a token but does not redirect home when there is no valid session", async () => {
    h.isValid = false;
    render(Page, { props: { data: { ...layout, token: "tok123" } } });
    await waitFor(() =>
      expect(h.confirmVerification).toHaveBeenCalledWith("tok123"),
    );
    expect(
      await screen.findByRole("link", { name: /sign in/i }),
    ).toBeInTheDocument();
    expect(h.goto).not.toHaveBeenCalledWith("/", expect.anything());
  });
});
