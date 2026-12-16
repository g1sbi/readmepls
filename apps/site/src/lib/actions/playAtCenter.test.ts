import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CENTER_BAND, playAtCenter, replay } from "./playAtCenter";

type Options = IntersectionObserverInit;
let observers: StubObserver[] = [];

class StubObserver {
  options: Options;
  observed: Element[] = [];
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(
    private cb: IntersectionObserverCallback,
    options: Options = {},
  ) {
    this.options = options;
    observers.push(this);
  }
  observe(el: Element) {
    this.observed.push(el);
  }
  trigger(isIntersecting: boolean) {
    const entries = this.observed.map(
      (target) => ({ target, isIntersecting }) as IntersectionObserverEntry,
    );
    this.cb(entries, this as unknown as IntersectionObserver);
  }
}

function setReducedMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduce && q.includes("reduce"),
    media: q,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  observers = [];
  vi.stubGlobal("IntersectionObserver", StubObserver);
  setReducedMotion(false);
});
afterEach(() => vi.unstubAllGlobals());

test("adds armed and observes with the centre band", () => {
  const node = document.createElement("div");
  playAtCenter(node);
  expect(node.classList.contains("armed")).toBe(true);
  expect(observers).toHaveLength(1);
  expect(observers[0]!.options.rootMargin).toBe("-45% 0px -45% 0px");
  expect(CENTER_BAND).toBe("-45% 0px -45% 0px");
  expect(observers[0]!.options.threshold).toBe(0);
});

test("adds run once the demo crosses the centre band", () => {
  const node = document.createElement("div");
  playAtCenter(node);
  observers[0]!.trigger(false);
  expect(node.classList.contains("run")).toBe(false);
  observers[0]!.trigger(true);
  expect(node.classList.contains("run")).toBe(true);
  expect(observers[0]!.unobserve).toHaveBeenCalledWith(node);
});

test("reduced motion leaves the last frame (no armed, no observer)", () => {
  setReducedMotion(true);
  const node = document.createElement("div");
  playAtCenter(node);
  expect(node.classList.contains("armed")).toBe(false);
  expect(observers).toHaveLength(0);
});

test("without IntersectionObserver it leaves the last frame", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const node = document.createElement("div");
  playAtCenter(node);
  expect(node.classList.contains("armed")).toBe(false);
  expect(node.classList.contains("run")).toBe(false);
});

test("destroy disconnects the observer", () => {
  const node = document.createElement("div");
  const action = playAtCenter(node);
  action?.destroy();
  expect(observers[0]!.disconnect).toHaveBeenCalled();
});

test("replay restarts every animation from 0", () => {
  const anims = [
    { currentTime: 3000, play: vi.fn() },
    { currentTime: 6000, play: vi.fn() },
  ];
  const getAnimations = vi.fn(() => anims);
  const node = { getAnimations } as unknown as HTMLElement;
  replay(node);
  expect(getAnimations).toHaveBeenCalledWith({ subtree: true });
  for (const a of anims) {
    expect(a.currentTime).toBe(0);
    expect(a.play).toHaveBeenCalledTimes(1);
  }
});

test("replay is a no-op when getAnimations is missing", () => {
  expect(() => replay({} as HTMLElement)).not.toThrow();
});
