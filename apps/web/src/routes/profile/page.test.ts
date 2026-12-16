import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/svelte";
import { page } from "../../__mocks__/app-stores.js";
import ProfilePage from "./+page.svelte";

const basePageValue = {
  params: {} as Record<string, string>,
  url: new URL("http://localhost/profile"),
  route: { id: "/profile" as string | null },
  status: 200,
  error: null,
  form: null,
  state: {} as Record<string, unknown>,
};

const clear = vi.fn();
const goto = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("$lib/pb.js", () => ({
  browserPb: () => ({ authStore: { clear } }),
}));
vi.mock("$app/navigation", () => ({ goto, invalidateAll: vi.fn() }));
const resolveSpy = vi.hoisted(() => vi.fn());
vi.mock("$app/paths", async (importOriginal) => {
  const real = await importOriginal<typeof import("$app/paths")>();
  resolveSpy.mockImplementation(real.resolve as (...a: unknown[]) => string);
  return { ...real, resolve: resolveSpy };
});
const signOut = vi.hoisted(() => vi.fn());
vi.mock("$lib/auth/sign-out.js", () => ({ signOut }));

const hosted = (tier = "standard") => ({
  email: "me@example.com",
  memberSince: "Nov 2026",
  tier,
  selfHosted: false,
});

function show(data: Record<string, unknown>) {
  page.set({ ...basePageValue, data });
  render(ProfilePage);
}

/** Answers the account call. The stats load on their own
 *  (ReadingStats.test.ts), so here they never land. */
function stubFetch(account: () => Promise<Response>) {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
    url.startsWith("/api/stats") ? new Promise<Response>(() => {}) : account(),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  clear.mockClear();
  goto.mockClear();
  stubFetch(async () => new Response(null, { status: 204 }));
});

describe("/profile", () => {
  it("shows the account and the standard plan", () => {
    show(hosted());
    expect(screen.getByText("me@example.com")).toBeInTheDocument();
    expect(screen.getByText("Member since Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("Standard")).toBeInTheDocument();
    expect(
      screen.getByText("Pro adds automatic tags and summaries."),
    ).toBeInTheDocument();
  });

  it("puts reading first, above the plan and account", () => {
    show(hosted());
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual(["Your reading", "Plan", "Account"]);
  });

  it("links to all your highlights", () => {
    show(hosted());
    expect(
      screen.getByRole("link", { name: "Your highlights" }),
    ).toHaveAttribute("href", "/highlights");
  });

  it("shows no usage, limit or reset", () => {
    show(hosted());
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(document.body.textContent).not.toMatch(
      /this month|Resets| of \d|limit/,
    );
  });

  it("shows just the plan name on pro", () => {
    show(hosted("pro"));
    expect(screen.getByText("Pro")).toBeInTheDocument();
    expect(screen.queryByText(/Pro adds/)).toBeNull();
    expect(screen.queryByText(/operator/)).toBeNull();
  });

  it("never says AI in its copy", () => {
    for (const data of [
      hosted(),
      hosted("pro"),
      { ...hosted(), selfHosted: true },
    ]) {
      show(data);
      expect(document.body.textContent).not.toMatch(/\bAI\b/);
      expect(document.body.innerHTML).not.toMatch(/\bAI\b/);
      cleanup();
    }
  });

  it("omits the member-since line when the date is unknown", () => {
    show({ ...hosted(), memberSince: null });
    expect(screen.getByText("me@example.com")).toBeInTheDocument();
    expect(screen.queryByText(/Member since/)).toBeNull();
  });

  it("self-hosted shows the plan and the operator sentence", () => {
    show({
      email: "me@example.com",
      memberSince: "Nov 2026",
      tier: "pro",
      selfHosted: true,
    });
    expect(screen.getByText("Pro")).toBeInTheDocument();
    expect(
      screen.getByText("Plan set by this instance's operator."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Pro adds/)).toBeNull();
  });

  it("has no upgrade or pro button", () => {
    show(hosted());
    expect(screen.queryByRole("button", { name: /pro|upgrade/i })).toBeNull();
  });

  it("links to the library export and signs out", async () => {
    show(hosted());
    expect(
      screen.getByRole("link", { name: "Export your library" }),
    ).toHaveAttribute("href", "/api/export?scope=library");
    expect(resolveSpy).toHaveBeenCalledWith("/api/export?scope=library");
    await fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalled();
  });

  async function openDelete() {
    show(hosted());
    await fireEvent.click(
      screen.getByRole("button", { name: "Delete account" }),
    );
    return screen.getByRole("alertdialog");
  }

  it("enables the delete confirm only after typing DELETE", async () => {
    await openDelete();
    const confirm = screen
      .getAllByRole("button", { name: "Delete account" })
      .at(-1)!;
    expect(confirm).toBeDisabled();
    await fireEvent.input(screen.getByLabelText("Type DELETE to confirm"), {
      target: { value: "DELETE" },
    });
    expect(confirm).toBeEnabled();
  });

  it("deletes, clears the session and goes to /login on 204", async () => {
    const fetchMock = stubFetch(
      async () => new Response(null, { status: 204 }),
    );
    await openDelete();
    await fireEvent.input(screen.getByLabelText("Type DELETE to confirm"), {
      target: { value: "DELETE" },
    });
    await fireEvent.click(
      screen.getAllByRole("button", { name: "Delete account" }).at(-1)!,
    );
    await waitFor(() => expect(goto).toHaveBeenCalledWith("/login"));
    expect(fetchMock).toHaveBeenCalledWith("/api/account", {
      method: "DELETE",
    });
    expect(clear).toHaveBeenCalled();
  });

  it("shows the server's error on failure", async () => {
    stubFetch(
      async () =>
        new Response(
          JSON.stringify({
            error: "Couldn't delete your account. Try again.",
          }),
          {
            status: 500,
          },
        ),
    );
    await openDelete();
    await fireEvent.input(screen.getByLabelText("Type DELETE to confirm"), {
      target: { value: "DELETE" },
    });
    await fireEvent.click(
      screen.getAllByRole("button", { name: "Delete account" }).at(-1)!,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't delete your account. Try again.",
    );
    expect(goto).not.toHaveBeenCalled();
  });
});
