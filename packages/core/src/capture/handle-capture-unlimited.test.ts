import { describe, it, expect, vi } from "vitest";
import type PocketBase from "pocketbase";
import { handleCapture, type EnqueueJob } from "./handle-capture.js";

// Saving is never limited, on any plan: capture never reads the user record
// (no tier, no usage) and never refuses a save. Whether the worker runs the
// AI provider is decided by the caller and passed through on the job.

function fakePb(opts: { cached?: boolean } = {}): PocketBase {
  const pb = {
    collection(name: string) {
      if (name === "content") {
        return {
          getFirstListItem: async () =>
            opts.cached ? { id: "c1" } : Promise.reject(new Error("nf")),
        };
      }
      if (name === "articles") return { create: async () => ({ id: "a1" }) };
      // No `users`: capture must not read the user's plan or usage.
      throw new Error(`unexpected collection ${name}`);
    },
  };
  return pb as unknown as PocketBase;
}

const URL1 = "https://example.com/q";

describe("handleCapture without a quota", () => {
  it("saves without reading the user", async () => {
    const enqueue = vi.fn<EnqueueJob>(async () => ({ created: true }));
    const r = await handleCapture(fakePb(), "u1", URL1, { ai: false, enqueue });
    expect(r).toEqual({
      status: 200,
      body: { articleId: "a1", cached: false },
    });
  });

  it("saves every time, however many saves came before", async () => {
    const enqueue = vi.fn<EnqueueJob>(async () => ({ created: true }));
    for (let i = 0; i < 60; i++) {
      const r = await handleCapture(fakePb(), "u1", `${URL1}/${i}`, {
        ai: false,
        enqueue,
      });
      expect(r.status).toBe(200);
    }
    expect(enqueue).toHaveBeenCalledTimes(60);
  });

  for (const ai of [true, false]) {
    it(`passes ai: ${ai} through to the job`, async () => {
      const enqueue = vi.fn<EnqueueJob>(async () => ({ created: true }));
      await handleCapture(fakePb(), "u1", URL1, { ai, enqueue });
      expect(enqueue).toHaveBeenCalledWith({
        user: "u1",
        canonical_url: URL1,
        ai,
      });
    });
  }

  it("does not enqueue on a cache hit", async () => {
    const enqueue = vi.fn<EnqueueJob>(async () => ({ created: true }));
    const r = await handleCapture(fakePb({ cached: true }), "u1", URL1, {
      ai: true,
      enqueue,
    });
    expect(r.body.cached).toBe(true);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
