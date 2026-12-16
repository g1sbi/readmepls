import { describe, it, expect, vi } from "vitest";
import { checkInstance, shortcutLabel } from "./options-model.js";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe("checkInstance", () => {
  it("rejects something that isn't a url", async () => {
    const f = vi.fn();
    expect(await checkInstance(f as unknown as typeof fetch, "nope")).toEqual({
      ok: false,
      error: "invalid",
    });
    expect(f).not.toHaveBeenCalled();
  });

  it("reports a server that doesn't answer the config probe", async () => {
    const f = vi.fn(async () => json(500, {}));
    expect(
      await checkInstance(f as unknown as typeof fetch, "https://x.test"),
    ).toEqual({ ok: false, error: "unreachable" });
  });

  it("reports a network failure as unreachable", async () => {
    const f = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(
      await checkInstance(f as unknown as typeof fetch, "https://x.test"),
    ).toEqual({ ok: false, error: "unreachable" });
  });

  it("returns the trimmed instance and its PocketBase url", async () => {
    const f = vi.fn(async () => json(200, { pbUrl: "https://pb.x" }));
    expect(
      await checkInstance(f as unknown as typeof fetch, " https://x.test/ "),
    ).toEqual({
      ok: true,
      instanceUrl: "https://x.test",
      pbUrl: "https://pb.x",
    });
    expect(f).toHaveBeenCalledWith("https://x.test/api/config");
  });
});

describe("shortcutLabel", () => {
  it("shows the popup shortcut", () => {
    expect(
      shortcutLabel([{ name: "_execute_action", shortcut: "Alt+Shift+S" }]),
    ).toBe("Alt+Shift+S");
  });

  it("says when no shortcut is set", () => {
    expect(shortcutLabel([])).toBe("Not set");
    expect(shortcutLabel([{ name: "_execute_action", shortcut: "" }])).toBe(
      "Not set",
    );
  });
});
