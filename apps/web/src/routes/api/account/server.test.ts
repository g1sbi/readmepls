import { describe, it, expect, vi } from "vitest";
import { DELETE } from "./+server.js";

function call(opts: {
  userId?: string | null;
  viaBearer?: boolean;
  del?: ReturnType<typeof vi.fn>;
}) {
  const del = opts.del ?? vi.fn().mockResolvedValue(true);
  const clear = vi.fn();
  const locals = {
    userId: opts.userId === undefined ? "u1" : opts.userId,
    viaBearer: opts.viaBearer ?? false,
    pb: { collection: vi.fn(() => ({ delete: del })), authStore: { clear } },
  } as never;
  return { del, clear, locals, res: DELETE({ locals } as never) };
}

describe("DELETE /api/account", () => {
  it("401s when signed out and deletes nothing", async () => {
    const { del, res } = call({ userId: null });
    await expect(res).rejects.toMatchObject({ status: 401 });
    expect(del).not.toHaveBeenCalled();
  });

  it("403s for bearer sessions and deletes nothing", async () => {
    const { del, res } = call({ viaBearer: true });
    await expect(res).rejects.toMatchObject({ status: 403 });
    expect(del).not.toHaveBeenCalled();
  });

  it("deletes the user, returns 204 and expires the auth cookie", async () => {
    const { del, clear, res } = call({});
    const r = await res;
    expect(del).toHaveBeenCalledWith("u1");
    expect(r.status).toBe(204);
    const cookie = r.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/^pb_auth=;/);
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Secure");
    expect(clear).toHaveBeenCalled();
  });

  it("500s with a generic message when PocketBase rejects", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { res } = call({ del: vi.fn().mockRejectedValue(new Error("boom")) });
    const r = await res;
    expect(r.status).toBe(500);
    expect(await r.json()).toEqual({
      error: "Couldn't delete your account. Try again.",
    });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
