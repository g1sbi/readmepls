import { describe, it, expect, vi } from "vitest";
import { PATCH, DELETE } from "./+server.js";

const TOKEN = "A".repeat(24);

function setup(opts: {
  userId?: string | null;
  viaBearer?: boolean;
  body?: unknown;
  share?: Record<string, unknown> | null;
}) {
  const share =
    opts.share === undefined
      ? {
          id: "s1",
          token: TOKEN,
          include_highlights: true,
          include_notes: true,
        }
      : opts.share;
  const getFirstListItem = vi.fn(async () => {
    if (!share) throw new Error("404");
    return share;
  });
  const update = vi.fn(async (_id: string, d: Record<string, unknown>) => ({
    ...share,
    ...d,
  }));
  const del = vi.fn(async () => true);
  const pb = {
    filter: vi.fn((s: string) => s),
    collection: vi.fn(() => ({ getFirstListItem, update, delete: del })),
  };
  const locals = {
    userId: opts.userId === undefined ? "u1" : opts.userId,
    viaBearer: opts.viaBearer ?? false,
    pb,
  };
  const request = { json: async () => opts.body ?? {} } as Request;
  return { pb, update, del, locals, request };
}

const ev = (s: ReturnType<typeof setup>, token = TOKEN) =>
  ({
    locals: s.locals,
    request: s.request,
    params: { token },
    url: new URL("https://fallback.test/api/share/x"),
  }) as never;

describe("PATCH /api/share/[token]", () => {
  it("401s signed out, 403s bearer", async () => {
    await expect(PATCH(ev(setup({ userId: null })))).rejects.toMatchObject({
      status: 401,
    });
    await expect(PATCH(ev(setup({ viaBearer: true })))).rejects.toMatchObject({
      status: 403,
    });
  });

  it("404s a malformed token without touching PocketBase", async () => {
    const s = setup({});
    await expect(PATCH(ev(s, "bad token!"))).rejects.toMatchObject({
      status: 404,
    });
    expect(s.pb.collection).not.toHaveBeenCalled();
  });

  it("400s a bad body", async () => {
    await expect(
      PATCH(ev(setup({ body: { include_notes: "yes" } }))),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("updates only the two booleans via the user's client", async () => {
    const s = setup({
      body: { include_notes: false, token: "x", user: "evil" },
    });
    const r = await PATCH(ev(s));
    expect(s.update).toHaveBeenCalledWith("s1", { include_notes: false });
    expect(r.status).toBe(200);
  });

  it("turning highlights off also turns notes off", async () => {
    const s = setup({ body: { include_highlights: false } });
    await PATCH(ev(s));
    expect(s.update).toHaveBeenCalledWith("s1", {
      include_highlights: false,
      include_notes: false,
    });
  });

  it("500s instead of trusting a malformed share record", async () => {
    const s = setup({ share: { id: "s1", token: TOKEN }, body: {} });
    await expect(PATCH(ev(s))).rejects.toBeDefined();
    expect(s.update).not.toHaveBeenCalled();
  });

  it("falls back to the request origin when ORIGIN is unset", async () => {
    delete process.env.ORIGIN;
    const s = setup({ body: { include_notes: false } });
    const r = await PATCH(ev(s));
    expect((await r.json()).url).toBe(`https://fallback.test/s/${TOKEN}`);
  });

  it("404s when the share isn't the caller's", async () => {
    const s = setup({ share: null, body: { include_notes: false } });
    await expect(PATCH(ev(s))).rejects.toMatchObject({ status: 404 });
    expect(s.update).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/share/[token]", () => {
  it("403s bearer, 401s signed out", async () => {
    await expect(DELETE(ev(setup({ viaBearer: true })))).rejects.toMatchObject({
      status: 403,
    });
    await expect(DELETE(ev(setup({ userId: null })))).rejects.toMatchObject({
      status: 401,
    });
  });

  it("404s a malformed token", async () => {
    const s = setup({});
    await expect(DELETE(ev(s, "nope"))).rejects.toMatchObject({ status: 404 });
    expect(s.pb.collection).not.toHaveBeenCalled();
  });

  it("deletes the owner's share and returns 204", async () => {
    const s = setup({});
    const r = await DELETE(ev(s));
    expect(s.del).toHaveBeenCalledWith("s1");
    expect(r.status).toBe(204);
  });

  it("404s when not the caller's", async () => {
    const s = setup({ share: null });
    await expect(DELETE(ev(s))).rejects.toMatchObject({ status: 404 });
    expect(s.del).not.toHaveBeenCalled();
  });
});
