import type PocketBase from "pocketbase";
import type { Component } from "svelte";

/** Where a module sits: `feature` is the wide left column (the ink tile),
 *  `side` the column beside it (Continue reading, later #15's goal tile). */
export type HomeSlot = "feature" | "side";

/** A home module: it loads its own data and has nothing to say (null) when
 *  it should not show this visit. */
export type HomeModule<T = unknown> = {
  id: string;
  slot: HomeSlot;
  load: (pb: PocketBase, now: Date) => Promise<T | null>;
  component: Component<{ data: T; now: Date }>;
};

/** The registry mixes modules whose data types differ. Each module's data
 *  only ever reaches its own component, so the erased form is `any` on
 *  purpose: `unknown` would reject every concrete component (props are
 *  contravariant). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyHomeModule = HomeModule<any>;

export type LoadedModule = Omit<AnyHomeModule, "load"> & { data: unknown };

/** Load every module in parallel, in registry order. A module that returns
 *  null or fails is left out, so one bad module never blanks home. */
export async function loadModules(
  modules: AnyHomeModule[],
  pb: PocketBase,
  now: Date,
): Promise<LoadedModule[]> {
  const data = await Promise.all(
    modules.map((m) =>
      m.load(pb, now).catch((err: unknown) => {
        console.error(err);
        return null;
      }),
    ),
  );
  return modules.flatMap(({ load: _load, ...m }, i) =>
    data[i] == null ? [] : [{ ...m, data: data[i] }],
  );
}
