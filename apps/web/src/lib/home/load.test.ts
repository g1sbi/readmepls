import { describe, it, expect, vi } from "vitest";
import { loadContinueReading, loadHomeStats, loadPick } from "./load.js";

type Opts = { filter?: string; fields?: string };

/** A PocketBase stand-in: `pb.filter` names which template it bound, and
 *  `getList` answers from `answer(opts)`. */
function fakePb(
  answer: (opts: Opts) => { items: unknown[]; totalItems: number },
) {
  const getList = vi.fn(async (_p: number, _n: number, opts: Opts) =>
    answer(opts),
  );
  const filter = vi.fn((tpl: string) =>
    tpl.startsWith("created") ? "SINCE" : "IN_PROGRESS",
  );
  const collection = vi.fn(() => ({ getList }));
  return { pb: { filter, collection } as never, getList, filter, collection };
}

const IN_PROGRESS_TPL =
  "status != {:archived} && progress > {:started} && progress < {:finished}";
const IN_PROGRESS_ARGS = {
  archived: "archived",
  started: 0.02,
  finished: 0.98,
};

describe("loadPick", () => {
  it("asks for the oldest never-opened, extracted article", async () => {
    const { pb, getList, collection } = fakePb(() => ({
      items: [{ id: "p1" }],
      totalItems: 1,
    }));
    expect(await loadPick(pb)).toEqual({ id: "p1" });
    expect(collection).toHaveBeenCalledWith("articles");
    expect(getList).toHaveBeenCalledWith(1, 1, {
      filter:
        'status = "unread" && progress = 0 && content.extract_status = "ok"',
      sort: "created",
      expand: "content.source",
      requestKey: null,
    });
  });

  it("returns null when nothing qualifies", async () => {
    const { pb } = fakePb(() => ({ items: [], totalItems: 0 }));
    expect(await loadPick(pb)).toBeNull();
  });
});

describe("loadContinueReading", () => {
  it("lists up to three started articles, most recently read first", async () => {
    const { pb, getList, filter } = fakePb(() => ({
      items: [{ id: "c1" }, { id: "c2" }],
      totalItems: 5,
    }));
    expect(await loadContinueReading(pb)).toEqual({
      articles: [{ id: "c1" }, { id: "c2" }],
      total: 5,
    });
    expect(filter).toHaveBeenCalledWith(IN_PROGRESS_TPL, IN_PROGRESS_ARGS);
    expect(getList).toHaveBeenCalledWith(1, 3, {
      filter: "IN_PROGRESS",
      sort: "-updated",
      expand: "content.source",
      requestKey: null,
    });
  });

  it("returns null when nothing is in progress", async () => {
    const { pb } = fakePb(() => ({ items: [], totalItems: 0 }));
    expect(await loadContinueReading(pb)).toBeNull();
  });
});

describe("loadHomeStats", () => {
  it("counts saved, in-progress and since-yesterday articles", async () => {
    const totals: Record<string, number> = {
      ALL: 10,
      IN_PROGRESS: 2,
      SINCE: 1,
    };
    const { pb, getList, filter } = fakePb((opts) => ({
      items: [],
      totalItems: totals[opts.filter ?? "ALL"]!,
    }));
    expect(
      await loadHomeStats(pb, new Date("2026-06-30T12:00:00.000Z")),
    ).toEqual({ savedTotal: 10, inProgress: 2, newSinceYesterday: 1 });
    expect(filter).toHaveBeenCalledWith(IN_PROGRESS_TPL, IN_PROGRESS_ARGS);
    expect(filter).toHaveBeenCalledWith("created >= {:t}", {
      t: "2026-06-29 12:00:00.000Z",
    });
    expect(getList).toHaveBeenCalledTimes(3);
    expect(getList).toHaveBeenCalledWith(1, 1, {
      fields: "id",
      requestKey: null,
    });
    for (const f of ["IN_PROGRESS", "SINCE"])
      expect(getList).toHaveBeenCalledWith(1, 1, {
        filter: f,
        fields: "id",
        requestKey: null,
      });
  });
});
