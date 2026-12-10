import { describe, it, expect, vi } from "vitest";
import { createShare, updateShare, stopShare } from "./client.js";

const share = {
  token: "t".repeat(22),
  url: "https://readmepls.com/s/abc",
  include_highlights: true,
  include_notes: true,
};
const reply = (body: unknown, status = 200) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("share client", () => {
  it("createShare posts the article id and returns the share", async () => {
    const f = reply(share);
    expect(await createShare(f, "a1")).toEqual({ ok: true, share });
    expect(f).toHaveBeenCalledWith(
      "/api/share",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ articleId: "a1" }),
      }),
    );
  });

  it("maps a 409 to the private-article message", async () => {
    const f = reply({ error: "x" }, 409);
    expect(await createShare(f, "a1")).toEqual({
      ok: false,
      message: "Private articles can't be shared.",
    });
  });

  it("shows the server's message for the not-yet-shareable 409", async () => {
    const f = reply({ error: "This article can't be shared yet." }, 409);
    expect(await createShare(f, "a1")).toEqual({
      ok: false,
      message: "This article can't be shared yet.",
    });
  });

  it("maps other failures, thrown fetches and bad shapes to the generic message", async () => {
    const generic = {
      ok: false,
      message: "Couldn't update the share. Try again.",
    };
    expect(await createShare(reply({}, 500), "a1")).toEqual(generic);
    expect(await createShare(reply({ nope: 1 }), "a1")).toEqual(generic);
    const boom = vi.fn().mockRejectedValue(new Error("offline"));
    expect(await createShare(boom, "a1")).toEqual(generic);
  });

  it("updateShare patches the token route", async () => {
    const f = reply({
      ...share,
      include_highlights: false,
      include_notes: false,
    });
    const r = await updateShare(f, "tok", { include_highlights: false });
    expect(r.ok && r.share.include_notes).toBe(false);
    expect(f).toHaveBeenCalledWith(
      "/api/share/tok",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ include_highlights: false }),
      }),
    );
  });

  it("stopShare deletes the token route", async () => {
    const f = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    expect(await stopShare(f, "tok")).toEqual({ ok: true });
    expect(f).toHaveBeenCalledWith(
      "/api/share/tok",
      expect.objectContaining({ method: "DELETE" }),
    );
    const bad = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    expect((await stopShare(bad, "tok")).ok).toBe(false);
  });
});
