import { describe, it, expect, vi, beforeEach } from "vitest";

const fakeService = { svc: true };
const mockServicePb = vi.hoisted(() => vi.fn());
const mockEnqueue = vi.hoisted(() => vi.fn(async () => ({ created: true })));
const mockPbEnqueue = vi.hoisted(() => vi.fn(() => mockEnqueue));
vi.mock("@readmepls/core", () => ({
  handleCapture: vi.fn(async () => ({ status: 200, body: { ok: true } })),
  pbEnqueue: mockPbEnqueue,
}));
vi.mock("$lib/server/pb.js", () => ({ servicePb: mockServicePb }));

import { POST } from "./+server.js";
import { handleCapture } from "@readmepls/core";

const mockCapture = handleCapture as unknown as ReturnType<typeof vi.fn>;

function ev(verified: boolean) {
  return {
    request: new Request("http://localhost/api/capture", {
      method: "POST",
      body: JSON.stringify({ url: "https://example.com" }),
    }),
    locals: { userId: "u1", verified, pb: {} },
  } as never;
}

beforeEach(() => {
  delete process.env.SELF_HOSTED;
  mockCapture.mockClear();
  mockServicePb.mockReset();
  mockServicePb.mockResolvedValue(fakeService);
  mockEnqueue.mockClear();
  mockPbEnqueue.mockClear();
});

describe("POST /api/capture verification gate", () => {
  it("rejects an unverified SaaS user with 403 before capturing", async () => {
    await expect(POST(ev(false))).rejects.toMatchObject({ status: 403 });
    expect(mockCapture).not.toHaveBeenCalled();
  });
  it("allows a verified user through", async () => {
    const res = await POST(ev(true));
    expect(res.status).toBe(200);
    expect(mockCapture).toHaveBeenCalled();
  });
  it("allows a self-host user regardless of verified", async () => {
    process.env.SELF_HOSTED = "true";
    await POST(ev(false));
    expect(mockCapture).toHaveBeenCalled();
  });
});

describe("POST /api/capture options", () => {
  it("never limits and leaves AI off when hosted", async () => {
    await POST(ev(true));
    expect(mockCapture.mock.calls[0]![3]).toEqual({
      ai: false,
      enqueue: expect.any(Function),
    });
  });
  it("turns AI on when self-hosted", async () => {
    process.env.SELF_HOSTED = "true";
    await POST(ev(true));
    expect(mockCapture.mock.calls[0]![3]).toEqual({
      ai: true,
      enqueue: expect.any(Function),
    });
  });
});

describe("POST /api/capture enqueue wiring", () => {
  for (const selfHosted of [false, true]) {
    it(`enqueues via the service client (self-hosted: ${selfHosted})`, async () => {
      if (selfHosted) process.env.SELF_HOSTED = "true";
      await POST(ev(true));
      const opts = mockCapture.mock.calls[0]![3];
      const job = {
        user: "u1",
        canonical_url: "https://example.com/",
        ai: selfHosted,
      };
      await expect(opts.enqueue(job)).resolves.toEqual({ created: true });
      expect(mockServicePb).toHaveBeenCalled();
      expect(mockPbEnqueue).toHaveBeenCalledWith(fakeService);
      expect(mockEnqueue).toHaveBeenCalledWith(job);
    });
  }
});
