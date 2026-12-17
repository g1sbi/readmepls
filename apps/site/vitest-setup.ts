// Node 25+ defines its own global `localStorage`/`sessionStorage`, which are
// undefined without --localstorage-file. Vitest's jsdom environment doesn't
// replace globals that already exist, so Node's shadow jsdom's working ones.
// Put jsdom's back; its real window is only reachable through `globalThis.jsdom`.
// (apps/web/vitest-setup.ts does the same.)
const realWindow = (globalThis as { jsdom?: { window?: Window } }).jsdom
  ?.window;
if (realWindow) {
  for (const key of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(globalThis, key, {
      value: realWindow[key],
      configurable: true,
      writable: true,
    });
  }
}
