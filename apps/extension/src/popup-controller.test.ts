import { describe, it, expect, vi } from "vitest";
import { createPopup, type PopupDeps } from "./popup-controller.js";
import type { StorageArea } from "./config.js";
import type { PbClient } from "./auth.js";
import type { PageInfo, PopupState } from "./view.js";

const WIKI: PageInfo = {
  title: "Navier–Stokes equations",
  url: "https://en.wikipedia.org/wiki/Navier–Stokes_equations",
};

function memStorage(initial: Record<string, unknown> = {}): StorageArea & {
  data: Record<string, unknown>;
} {
  const data = { ...initial };
  return {
    data,
    get: async (keys) => Object.fromEntries(keys.map((k) => [k, data[k]])),
    set: async (items) => {
      Object.assign(data, items);
    },
  };
}

const pbError = (status: number) => Object.assign(new Error("pb"), { status });

/** refresh: true = valid, or an HTTP status to fail with (0 = no response). */
function fakePb(refresh: true | number, login: true | number = true): PbClient {
  let token = "";
  return {
    authStore: {
      get token() {
        return token;
      },
      get isValid() {
        return token !== "";
      },
      model: null,
      save: (t: string) => {
        token = t;
      },
      clear: () => {
        token = "";
      },
    },
    collection: () => ({
      authWithPassword: async () => {
        if (login !== true) throw pbError(login);
        token = "fresh";
        return { token };
      },
      authRefresh: async () => {
        if (refresh !== true) throw pbError(refresh);
        token = "refreshed";
        return {};
      },
    }),
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

function setup(opts: {
  captureStatus?: number;
  captureBody?: unknown;
  configFails?: boolean;
  refresh?: true | number;
  login?: true | number;
  noToken?: boolean;
  tab?: PageInfo;
}) {
  const states: PopupState[] = [];
  const storage = memStorage({
    instanceUrl: "https://x.test",
    token: opts.noToken ? "" : "jwt",
    email: opts.noToken ? "" : "ada@example.com",
  });
  const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/config")) {
      if (opts.configFails) throw new Error("offline");
      return json(200, { pbUrl: "https://pb.x.test" });
    }
    if (url.endsWith("/api/capture")) {
      return json(
        opts.captureStatus ?? 200,
        opts.captureBody ?? { articleId: "a1", cached: false },
      );
    }
    throw new Error(`unexpected ${url}`);
  });
  const deps: PopupDeps = {
    storage,
    fetch: fetchFn as unknown as typeof fetch,
    activeTab: async () => opts.tab ?? WIKI,
    makePb: () => fakePb(opts.refresh ?? true, opts.login ?? true),
    openTab: vi.fn(),
    openOptions: vi.fn(),
    close: vi.fn(),
    onState: (s) => states.push(s),
  };
  const popup = createPopup(deps);
  const captures = () =>
    fetchFn.mock.calls.filter(([u]) => String(u).endsWith("/api/capture"))
      .length;
  return { popup, deps, states, storage, captures };
}

const kinds = (s: PopupState[]) => s.map((x) => x.kind);

describe("popup controller", () => {
  it("boots to ready with a valid session", async () => {
    const { popup, states } = setup({});
    await popup.boot();
    expect(kinds(states)).toEqual(["booting", "ready"]);
  });

  it("boots to signed out without a valid session", async () => {
    const { popup, states } = setup({ noToken: true });
    await popup.boot();
    expect(popup.state().kind).toBe("signedOut");
    expect(kinds(states)[0]).toBe("booting");
  });

  it("shows unreachable when the instance config can't be fetched", async () => {
    const { popup } = setup({ configFails: true });
    await popup.boot();
    expect(popup.state()).toEqual({ kind: "unreachable", host: "x.test" });
  });

  it("saves a fresh page", async () => {
    const { popup, states } = setup({});
    await popup.boot();
    await popup.dispatch("save");
    expect(kinds(states).slice(-2)).toEqual(["saving", "saved"]);
    expect(popup.state()).toMatchObject({ articleId: "a1", already: false });
  });

  it("reports a page that was already saved", async () => {
    const { popup } = setup({ captureBody: { articleId: "a1", cached: true } });
    await popup.boot();
    await popup.dispatch("save");
    expect(popup.state()).toMatchObject({ kind: "saved", already: true });
  });

  it("signs out on 401 and says why", async () => {
    const { popup, storage } = setup({ captureStatus: 401 });
    await popup.boot();
    await popup.dispatch("save");
    expect(popup.state()).toEqual({ kind: "signedOut", note: "expired" });
    expect(storage.data.token).toBe("");
  });

  it("asks for verification on 403", async () => {
    const { popup } = setup({ captureStatus: 403 });
    await popup.boot();
    await popup.dispatch("save");
    expect(popup.state().kind).toBe("unverified");
  });

  it("offers a retry on a server error", async () => {
    const { popup } = setup({ captureStatus: 500 });
    await popup.boot();
    await popup.dispatch("save");
    expect(popup.state()).toMatchObject({ kind: "failed", reason: "error" });
  });

  it("sends one capture for a double press", async () => {
    const { popup, captures } = setup({});
    await popup.boot();
    await Promise.all([popup.dispatch("save"), popup.dispatch("save")]);
    expect(captures()).toBe(1);
  });

  it("never sends a browser page to the server", async () => {
    const { popup, captures } = setup({
      tab: { title: "New Tab", url: "chrome://newtab/" },
    });
    await popup.boot();
    await popup.dispatch("save");
    expect(captures()).toBe(0);
    expect(popup.state().kind).toBe("ready");
  });

  it("opens the saved article and closes the popup", async () => {
    const { popup, deps } = setup({});
    await popup.boot();
    await popup.dispatch("save");
    await popup.dispatch("openArticle");
    expect(deps.openTab).toHaveBeenCalledWith("https://x.test/read/a1");
    expect(deps.close).toHaveBeenCalled();
  });

  it("opens signup from the sign-in form", async () => {
    const { popup, deps } = setup({ noToken: true });
    await popup.boot();
    await popup.dispatch("openApp");
    expect(deps.openTab).toHaveBeenCalledWith(
      "https://x.test/login?mode=signup",
    );
  });

  it("signs in and stores the session", async () => {
    const { popup, storage } = setup({ noToken: true });
    await popup.boot();
    await popup.dispatch("signIn", {
      email: "ada@example.com",
      password: "pw",
    });
    expect(popup.state().kind).toBe("ready");
    expect(storage.data.token).toBe("fresh");
    expect(storage.data.email).toBe("ada@example.com");
  });

  it("signs out from the footer", async () => {
    const { popup, storage } = setup({});
    await popup.boot();
    await popup.dispatch("signOut");
    expect(popup.state()).toEqual({ kind: "signedOut" });
    expect(storage.data.token).toBe("");
  });

  it("keeps the refreshed token so the session doesn't lapse", async () => {
    const { popup, storage } = setup({});
    await popup.boot();
    expect(storage.data.token).toBe("refreshed");
  });

  it("says why when a stored session was rejected, and forgets it", async () => {
    const { popup, storage } = setup({ refresh: 401 });
    await popup.boot();
    expect(popup.state()).toEqual({ kind: "signedOut", note: "expired" });
    expect(storage.data.token).toBe("");
  });

  it("shows unreachable, not signed out, when the server is down", async () => {
    const { popup, storage } = setup({ refresh: 0 });
    await popup.boot();
    expect(popup.state()).toEqual({ kind: "unreachable", host: "x.test" });
    expect(storage.data.token).toBe("jwt");
  });

  it("blames the password only when the server rejects it", async () => {
    const { popup } = setup({ noToken: true, login: 400 });
    await popup.boot();
    await popup.dispatch("signIn", { email: "a@b.c", password: "nope" });
    expect(popup.state().kind).toBe("signInFailed");
  });

  it("reports an unreachable server on sign-in, not a wrong password", async () => {
    const { popup } = setup({ noToken: true, login: 0 });
    await popup.boot();
    await popup.dispatch("signIn", { email: "a@b.c", password: "pw" });
    expect(popup.state()).toEqual({ kind: "unreachable", host: "x.test" });
  });
});
