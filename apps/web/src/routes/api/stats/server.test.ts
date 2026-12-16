import { describe, it, expect, vi, beforeEach } from "vitest";

const { fetchReadingStats } = vi.hoisted(() => ({
  fetchReadingStats: vi.fn(),
}));
vi.mock("@readmepls/core", () => ({ fetchReadingStats }));

import { GET } from "./+server.js";

const pb = {};
const evt = (search: string, userId: string | null) =>
  ({
    url: new URL(`http://localhost/api/stats${search}`),
    locals: { userId, pb },
  }) as unknown as Parameters<typeof GET>[0];

describe("GET /api/stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchReadingStats.mockResolvedValue({ saved: 3 });
  });

  it("401s when signed out", async () => {
    await expect(GET(evt("", null))).rejects.toMatchObject({ status: 401 });
    expect(fetchReadingStats).not.toHaveBeenCalled();
  });

  it("answers as the caller, in their time zone, and is never cached", async () => {
    const res = await GET(evt("?tz=Europe/Rome", "u1"));
    expect(await res.json()).toEqual({ saved: 3 });
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(fetchReadingStats).toHaveBeenCalledWith(
      pb,
      expect.any(Date),
      "Europe/Rome",
    );
  });

  it("falls back to UTC when no time zone is sent", async () => {
    await GET(evt("", "u1"));
    expect(fetchReadingStats.mock.calls[0]![2]).toBe("UTC");
  });

  it("400s on a time zone that doesn't exist", async () => {
    await expect(GET(evt("?tz=Mars/Olympus", "u1"))).rejects.toMatchObject({
      status: 400,
    });
    expect(fetchReadingStats).not.toHaveBeenCalled();
  });
});
