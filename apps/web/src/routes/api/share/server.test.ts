import { describe, it, expect, vi, beforeEach } from "vitest";
import { isShareToken } from "@readmepls/core";

const svcCreate = vi.fn();
const svcFirst = vi.fn();
const svcGetOne = vi.fn();
vi.mock("$lib/server/pb.js", () => ({
  servicePb: async () => ({
    filter: (s: string) => s,
    collection: () => ({
      create: svcCreate,
      getFirstListItem: svcFirst,
      getOne: svcGetOne,
    }),
  }),
}));

import { POST } from "./+server.js";

function call(opts: {
  userId?: string | null;
  viaBearer?: boolean;
  verified?: boolean;
  body?: unknown;
  article?: Record<string, unknown> | null;
}) {
  const getOne = vi.fn(async () => {
    if (opts.article === null) throw new Error("404");
    return opts.article ?? { id: "a1", is_private: false, content: "c1" };
  });
  const locals = {
    userId: opts.userId === undefined ? "u1" : opts.userId,
    viaBearer: opts.viaBearer ?? false,
    verified: opts.verified ?? true,
    pb: { collection: vi.fn(() => ({ getOne })) },
  } as never;
  const request = {
    json: async () =>
      opts.body === undefined ? { articleId: "a1" } : opts.body,
  } as Request;
  return {
    getOne,
    res: POST({
      locals,
      request,
      url: new URL("https://fallback.test/api/share"),
    } as never),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.SELF_HOSTED;
  process.env.ORIGIN = "https://readmepls.test/";
  svcFirst.mockRejectedValue(new Error("none"));
  svcGetOne.mockResolvedValue({ id: "c1", extract_status: "ok" });
  svcCreate.mockImplementation(async (d: Record<string, unknown>) => ({
    id: "s1",
    ...d,
  }));
});

describe("POST /api/share", () => {
  it("401s when signed out", async () => {
    await expect(call({ userId: null }).res).rejects.toMatchObject({
      status: 401,
    });
  });

  it("403s for bearer sessions", async () => {
    await expect(call({ viaBearer: true }).res).rejects.toMatchObject({
      status: 403,
    });
    expect(svcCreate).not.toHaveBeenCalled();
  });

  it("403s when unverified on hosted, passes on self-hosted", async () => {
    await expect(call({ verified: false }).res).rejects.toMatchObject({
      status: 403,
    });
    process.env.SELF_HOSTED = "true";
    const r = await call({ verified: false }).res;
    expect(r.status).toBe(200);
  });

  it("400s on a bad body", async () => {
    await expect(call({ body: { articleId: 5 } }).res).rejects.toMatchObject({
      status: 400,
    });
    await expect(call({ body: {} }).res).rejects.toMatchObject({
      status: 400,
    });
  });

  it("404s when the caller can't read the article", async () => {
    await expect(call({ article: null }).res).rejects.toMatchObject({
      status: 404,
    });
    expect(svcCreate).not.toHaveBeenCalled();
  });

  it("409s for a private article", async () => {
    const r = await call({ article: { id: "a1", is_private: true } }).res;
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({
      error: "Private articles can't be shared.",
    });
    expect(svcCreate).not.toHaveBeenCalled();
  });

  it("409s when the article has no content yet", async () => {
    const r = await call({
      article: { id: "a1", is_private: false, content: "" },
    }).res;
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({
      error: "This article can't be shared yet.",
    });
    expect(svcCreate).not.toHaveBeenCalled();
  });

  it("409s when extraction failed", async () => {
    svcGetOne.mockResolvedValue({ id: "c1", extract_status: "failed" });
    const r = await call({}).res;
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({
      error: "This article can't be shared yet.",
    });
    expect(svcCreate).not.toHaveBeenCalled();
  });

  it("shares a partial extraction", async () => {
    svcGetOne.mockResolvedValue({ id: "c1", extract_status: "partial" });
    expect((await call({}).res).status).toBe(200);
  });

  it("falls back to the request origin when ORIGIN is unset", async () => {
    delete process.env.ORIGIN;
    const body = await (await call({}).res).json();
    expect(body.url).toBe(`https://fallback.test/s/${body.token}`);
  });

  it("returns the winner's share when a concurrent create loses the race", async () => {
    const winner = {
      id: "s0",
      token: "W".repeat(24),
      include_highlights: true,
      include_notes: true,
    };
    svcFirst.mockRejectedValueOnce(new Error("none"));
    svcFirst.mockResolvedValueOnce(winner);
    svcCreate.mockRejectedValue(new Error("unique constraint"));
    const r = await call({}).res;
    expect(r.status).toBe(200);
    expect((await r.json()).token).toBe(winner.token);
  });

  it("rethrows a create failure when no share exists afterwards", async () => {
    svcCreate.mockRejectedValue(new Error("boom"));
    await expect(call({}).res).rejects.toThrow("boom");
  });

  it("creates a share via the service client", async () => {
    const r = await call({}).res;
    expect(r.status).toBe(200);
    const data = svcCreate.mock.calls[0]![0];
    expect(data).toMatchObject({
      user: "u1",
      article: "a1",
      include_highlights: true,
      include_notes: true,
    });
    expect(isShareToken(data.token)).toBe(true);
    expect(await r.json()).toEqual({
      token: data.token,
      url: `https://readmepls.test/s/${data.token}`,
      include_highlights: true,
      include_notes: true,
    });
  });

  it("returns the existing share instead of creating another", async () => {
    svcFirst.mockResolvedValue({
      id: "s0",
      token: "T".repeat(24),
      include_highlights: true,
      include_notes: false,
    });
    const r = await call({}).res;
    expect(svcCreate).not.toHaveBeenCalled();
    expect(await r.json()).toEqual({
      token: "T".repeat(24),
      url: `https://readmepls.test/s/${"T".repeat(24)}`,
      include_highlights: true,
      include_notes: false,
    });
  });
});
