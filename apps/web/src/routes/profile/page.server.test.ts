import { describe, it, expect, vi, afterEach } from "vitest";
import { isRedirect } from "@sveltejs/kit";
import { load } from "./+page.server.js";

function event(user: Record<string, unknown> | null) {
  const getOne = vi.fn(async () => user);
  return {
    getOne,
    ev: {
      locals: {
        userId: user ? "u1" : null,
        pb: { collection: () => ({ getOne }) },
      },
    } as unknown as Parameters<typeof load>[0],
  };
}

const base = { email: "a@b.co", created: "2026-11-14 10:00:00.000Z" };

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/profile load", () => {
  it("returns the account and plan, and no usage", async () => {
    const { ev, getOne } = event({
      ...base,
      tier: "standard",
      monthly_quota_used: 12,
      quota_period: "2026-12",
    });
    const data = await load(ev);
    expect(getOne).toHaveBeenCalledWith("u1");
    expect(data).toEqual({
      email: "a@b.co",
      memberSince: "Nov 2026",
      tier: "standard",
      selfHosted: false,
    });
  });

  it("returns pro for a hosted pro user", async () => {
    const { ev } = event({ ...base, tier: "pro" });
    expect(((await load(ev)) as { tier: string }).tier).toBe("pro");
  });

  it("flags self-hosted", async () => {
    vi.stubEnv("SELF_HOSTED", "true");
    const { ev } = event({ ...base, tier: "pro" });
    const data = (await load(ev)) as { selfHosted: boolean };
    expect(data.selfHosted).toBe(true);
    expect(data).not.toHaveProperty("usage");
  });

  it("shows the effective tier when self-hosted with an AI provider", async () => {
    vi.stubEnv("SELF_HOSTED", "true");
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-x");
    const { ev } = event({ ...base, tier: "standard" });
    expect(((await load(ev)) as { tier: string }).tier).toBe("pro");
  });

  it("shows standard when self-hosted with no AI provider", async () => {
    vi.stubEnv("SELF_HOSTED", "true");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AI_PROVIDER", "");
    const { ev } = event({ ...base, tier: "pro" });
    expect(((await load(ev)) as { tier: string }).tier).toBe("standard");
  });

  it("omits member-since when created doesn't parse", async () => {
    const { ev } = event({ ...base, created: "", tier: "standard" });
    const data = (await load(ev)) as { memberSince: string | null };
    expect(data.memberSince).toBeNull();
  });

  it("treats an empty tier as standard", async () => {
    const { ev } = event({ ...base, tier: "" });
    expect(((await load(ev)) as { tier: string }).tier).toBe("standard");
  });

  it("redirects to /login when unauthenticated (as routeGuard does)", async () => {
    const { ev } = event(null);
    try {
      await load(ev);
      expect.unreachable("expected redirect");
    } catch (e) {
      expect(isRedirect(e)).toBe(true);
      expect((e as { location: string }).location).toBe("/login");
    }
  });
});
