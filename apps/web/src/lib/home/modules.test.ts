import { describe, it, expect, vi, afterEach } from "vitest";
import { loadModules, type HomeModule } from "./modules.js";

const pb = { tag: "pb" } as never;
const now = new Date("2026-12-10T09:00:00.000Z");
const Stub = (() => {}) as unknown as HomeModule["component"];

function mod(id: string, load: HomeModule["load"]): HomeModule {
  return { id, slot: "feature", load, component: Stub };
}

afterEach(() => vi.restoreAllMocks());

describe("loadModules", () => {
  it("keeps registry order and drops modules with nothing to show", async () => {
    const out = await loadModules(
      [
        mod("m1", async () => "a"),
        mod("m2", async () => null),
        mod("m3", async () => "c"),
      ],
      pb,
      now,
    );
    expect(out.map((m) => [m.id, m.data])).toEqual([
      ["m1", "a"],
      ["m3", "c"],
    ]);
    expect(out[0]).toMatchObject({ slot: "feature", component: Stub });
    expect(out[0]).not.toHaveProperty("load");
  });

  it("loads modules in parallel", async () => {
    let release!: (v: string) => void;
    const first = vi.fn(() => new Promise<string>((r) => (release = r)));
    const second = vi.fn(async () => "b");
    const pending = loadModules([mod("m1", first), mod("m2", second)], pb, now);
    expect(second).toHaveBeenCalled();
    release("a");
    expect((await pending).map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("drops a failing module and logs it, keeping the rest", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("boom");
    const out = await loadModules(
      [
        mod("m1", async () => {
          throw boom;
        }),
        mod("m2", async () => "b"),
      ],
      pb,
      now,
    );
    expect(out.map((m) => m.id)).toEqual(["m2"]);
    expect(log).toHaveBeenCalledWith(boom);
  });

  it("passes pb and now to every loader", async () => {
    const load = vi.fn(async () => null);
    await loadModules([mod("m1", load), mod("m2", load)], pb, now);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenCalledWith(pb, now);
  });
});
