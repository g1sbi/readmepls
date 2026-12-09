import { describe, it, expect, beforeEach, vi } from "vitest";

const svc = vi.hoisted(() => {
  const state = {
    job: null as { id: string; status: string } | null,
    update: vi.fn(async () => ({})),
    filter: (raw: string) => raw,
    collection: () => ({
      getFirstListItem: async () => {
        if (!state.job) throw new Error("nf");
        return state.job;
      },
      update: state.update,
    }),
  };
  return state;
});
vi.mock("$lib/server/pb.js", () => ({ servicePb: async () => svc }));

import { POST } from "./+server.js";

function ev(verified: boolean) {
  return {
    request: new Request("http://localhost/api/retry", {
      method: "POST",
      body: JSON.stringify({ articleId: "a1" }),
    }),
    // getOne rejects -> handler catches -> null -> 404, proving the gate passed.
    locals: {
      userId: "u1",
      verified,
      pb: {
        collection: () => ({
          getOne: async () => {
            throw new Error("nf");
          },
        }),
      },
    },
  } as never;
}

beforeEach(() => {
  delete process.env.SELF_HOSTED;
  svc.job = null;
  svc.update.mockClear();
});

describe("POST /api/retry verification gate", () => {
  it("rejects an unverified SaaS user with 403", async () => {
    await expect(POST(ev(false))).rejects.toMatchObject({ status: 403 });
  });
  it("passes the gate for a verified user (reaches article lookup -> 404)", async () => {
    await expect(POST(ev(true))).rejects.toMatchObject({ status: 404 });
  });
});

describe("POST /api/retry job reset", () => {
  function owned(): never {
    return {
      request: new Request("http://localhost/api/retry", {
        method: "POST",
        body: JSON.stringify({ articleId: "a1" }),
      }),
      locals: {
        userId: "u1",
        verified: true,
        pb: {
          collection: () => ({
            getOne: async () => ({
              id: "a1",
              canonical_url: "https://example.com/x",
            }),
          }),
        },
      },
    } as never;
  }

  it("re-queues a failed job", async () => {
    svc.job = { id: "j1", status: "failed" };
    const res = await POST(owned());
    expect(res.status).toBe(200);
    expect(svc.update).toHaveBeenCalledWith("j1", {
      status: "queued",
      attempts: 0,
      last_error: "",
      locked_at: "",
      locked_by: "",
    });
  });

  for (const status of ["done", "queued", "running"]) {
    it(`refuses a ${status} job with 409 and leaves it alone`, async () => {
      svc.job = { id: "j1", status };
      const res = await POST(owned());
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "Nothing to retry." });
      expect(svc.update).not.toHaveBeenCalled();
    });
  }

  it("refuses with 409 when there is no job", async () => {
    svc.job = null;
    const res = await POST(owned());
    expect(res.status).toBe(409);
    expect(svc.update).not.toHaveBeenCalled();
  });
});
