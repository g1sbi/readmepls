import { describe, it, expect, vi } from "vitest";
import { login, checkToken, authFailure, type PbClient } from "./auth.js";

/** PocketBase's ClientResponseError carries the HTTP status; 0 = no response. */
const pbError = (status: number) => Object.assign(new Error("pb"), { status });

function fakePb(opts: {
  refresh?: "ok" | number; // number = throw with that status
  refreshedToken?: string;
  login?: "ok" | number;
  loginToken?: string;
  recordEmail?: string;
}): PbClient {
  let valid = false;
  let token = "";
  return {
    authStore: {
      get model() {
        return valid && opts.recordEmail ? { email: opts.recordEmail } : null;
      },
      get token() {
        return token;
      },
      get isValid() {
        return valid;
      },
      save: (t: string) => {
        token = t;
        valid = true;
      },
      clear: () => {
        token = "";
        valid = false;
      },
    },
    collection: () => ({
      authWithPassword: vi.fn(async () => {
        if (typeof opts.login === "number") throw pbError(opts.login);
        token = opts.loginToken ?? "logged-in";
        valid = true;
        return { token };
      }),
      authRefresh: vi.fn(async () => {
        if (typeof opts.refresh === "number") throw pbError(opts.refresh);
        if (opts.refreshedToken) token = opts.refreshedToken;
        valid = true;
        return {};
      }),
    }),
  };
}

describe("login", () => {
  it("authenticates and returns the token and account email", async () => {
    const pb = fakePb({ loginToken: "jwt123", recordEmail: "ada@example.com" });
    expect(await login(pb, "ADA@example.com", "pw")).toEqual({
      token: "jwt123",
      email: "ada@example.com",
    });
  });

  it("falls back to the typed email when the record has none", async () => {
    const pb = fakePb({ loginToken: "jwt123" });
    expect(await login(pb, "a@b.c", "pw")).toEqual({
      token: "jwt123",
      email: "a@b.c",
    });
  });
});

describe("authFailure", () => {
  it("treats 400/401/403/404 as the server saying no", () => {
    for (const s of [400, 401, 403, 404]) {
      expect(authFailure(pbError(s))).toBe("rejected");
    }
  });

  it("treats no response or a server error as unreachable", () => {
    expect(authFailure(pbError(0))).toBe("unreachable");
    expect(authFailure(pbError(502))).toBe("unreachable");
    expect(authFailure(new TypeError("Failed to fetch"))).toBe("unreachable");
  });
});

describe("checkToken", () => {
  it("returns the refreshed token when refresh succeeds", async () => {
    const pb = fakePb({ refresh: "ok", refreshedToken: "newer-jwt" });
    expect(await checkToken(pb, "stored-jwt")).toEqual({
      kind: "valid",
      token: "newer-jwt",
    });
  });

  it("reports a token the server rejects", async () => {
    const pb = fakePb({ refresh: 401 });
    expect(await checkToken(pb, "stale-jwt")).toEqual({ kind: "rejected" });
  });

  it("reports an unreachable server, not a sign-out", async () => {
    const pb = fakePb({ refresh: 0 });
    expect(await checkToken(pb, "jwt")).toEqual({ kind: "unreachable" });
  });

  it("reports no session for an empty stored token", async () => {
    const pb = fakePb({ refresh: "ok" });
    expect(await checkToken(pb, "")).toEqual({ kind: "none" });
  });
});
