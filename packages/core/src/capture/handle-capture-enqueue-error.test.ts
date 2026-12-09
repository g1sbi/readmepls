import { describe, it, expect, vi } from "vitest";
import type PocketBase from "pocketbase";
import { handleCapture, pbEnqueue } from "./handle-capture.js";

// The job is enqueued through an injected `enqueue` (the service client in
// production), never through the user's own client. A real failure to
// enqueue (DB down, permission misconfig, etc.) must not be silently
// swallowed — doing so leaves an article with no job to ever process. Only
// the unique-index violation (the same URL already queued) is a tolerable
// no-op, reported as `created: false`.
function fakePb(): PocketBase & { articlesCreate: ReturnType<typeof vi.fn> } {
  const articlesCreate = vi.fn(async () => ({ id: "art1" }));
  const pb = {
    articlesCreate,
    collection(name: string) {
      if (name === "content") {
        return {
          getFirstListItem: async () => Promise.reject(new Error("not found")),
        };
      }
      if (name === "articles") {
        return { create: articlesCreate };
      }
      // No `jobs`: the user's client must never be used to enqueue.
      throw new Error(`unexpected collection ${name}`);
    },
  };
  return pb as unknown as PocketBase & {
    articlesCreate: ReturnType<typeof vi.fn>;
  };
}

describe("handleCapture enqueue", () => {
  it("enqueues through the injected enqueue, not the user's client", async () => {
    const pb = fakePb();
    const enqueue = vi.fn(async () => ({ created: true }));
    const r = await handleCapture(pb, "user1", "https://example.com/a?x=1", {
      ai: false,
      enqueue,
    });
    expect(r.status).toBe(200);
    expect(enqueue).toHaveBeenCalledWith({
      user: "user1",
      canonical_url: "https://example.com/a?x=1",
      ai: false,
    });
    expect(pb.articlesCreate).toHaveBeenCalled();
  });

  it("surfaces an enqueue error instead of orphaning an article", async () => {
    const pb = fakePb();
    await expect(
      handleCapture(pb, "user1", "https://example.com/boom", {
        ai: false,
        enqueue: () => Promise.reject(new Error("database is unavailable")),
      }),
    ).rejects.toThrow(/database is unavailable/);
    // The article must not have been created when the job could not be enqueued.
    expect(pb.articlesCreate).not.toHaveBeenCalled();
  });

  it("saves the article when the URL was already queued", async () => {
    const pb = fakePb();
    const r = await handleCapture(pb, "user1", "https://example.com/dup", {
      ai: false,
      enqueue: async () => ({ created: false }),
    });
    expect(r.status).toBe(200);
    expect(pb.articlesCreate).toHaveBeenCalled();
  });
});

describe("pbEnqueue", () => {
  function jobsPb(create: (body: unknown) => Promise<unknown>): PocketBase {
    return {
      collection(name: string) {
        if (name !== "jobs") throw new Error(`unexpected collection ${name}`);
        return { create };
      },
    } as unknown as PocketBase;
  }

  for (const ai of [true, false]) {
    it(`creates a queued extract job (ai: ${ai})`, async () => {
      const create = vi.fn(async () => ({ id: "j1" }));
      const r = await pbEnqueue(jobsPb(create))({
        user: "u1",
        canonical_url: "https://example.com/x",
        ai,
      });
      expect(r).toEqual({ created: true });
      expect(create).toHaveBeenCalledWith({
        user: "u1",
        canonical_url: "https://example.com/x",
        type: "extract",
        status: "queued",
        attempts: 0,
        ai,
      });
    });
  }

  it("reports a unique violation as a joined job", async () => {
    const uniqueErr = {
      data: { canonical_url: { code: "validation_not_unique" } },
    };
    const r = await pbEnqueue(jobsPb(() => Promise.reject(uniqueErr)))({
      user: "u1",
      canonical_url: "https://example.com/dup",
      ai: false,
    });
    expect(r).toEqual({ created: false });
  });

  it("rethrows any other error", async () => {
    await expect(
      pbEnqueue(jobsPb(() => Promise.reject(new Error("db down"))))({
        user: "u1",
        canonical_url: "https://example.com/x",
        ai: false,
      }),
    ).rejects.toThrow(/db down/);
  });
});
