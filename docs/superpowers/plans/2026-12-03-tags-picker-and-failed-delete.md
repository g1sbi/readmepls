# Tags Line + Picker, and Delete on a Failed Article — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `TagEditor` with a quiet `#tag` line plus a tag picker (popover on desktop, sheet on phones), shared by the reader and library cards; and add Delete to a failed article's notice.

**Architecture:** IO lives in `$lib/tags/actions.ts` (PocketBase reads/writes, mocked in tests). A pure `pickerRows()` decides what the picker lists. A runes class, `ArticleTagsController`, holds the reader's tag state with optimistic updates and revert. The components are display-only `TagLine` and editor `TagPicker`, plus the reader's compositions `ArticleTags` (desktop popover) and `TagPickerSheet` (phone sheet). Delete reuses the reader's existing `ConfirmAction` flow.

**Tech Stack:** SvelteKit + Svelte 5 runes, Tailwind v4 + shadcn-svelte (`ui/popover`, `ui/command`, `ui/BottomSheet`), PocketBase JS SDK, Vitest + @testing-library/svelte.

**Spec:** `docs/superpowers/specs/2026-12-03-tags-picker-and-failed-delete-design.md`
**Issues:** #29 (tags), #32 (Delete). **Mockups:** `docs/superpowers/mockups/2026-12-03-tags/`

## Global Constraints

- TDD: every production change is driven by a test that failed first.
- Tokens only: never hardcode a color or font in a component; use `tokens.css` vars or the shadcn bridge classes.
- Don't import `bits-ui` outside `lib/components/ui/` (guarded by `ui/no-hand-rolled.test.ts`).
- Mobile-first: usable at 360px, tap targets ≥ 44px, no horizontal overflow.
- Copy is sentence case.
- Picker rows: 36px on a fine pointer, 44px under `(pointer: coarse)`; one shared 16px content inset in the popover (6px list padding + 10px row padding).
- Picker error copy, exact: `Couldn't save that tag. Try again.`
- PocketBase filters use `pb.filter()` placeholders, never string interpolation.
- Tests: `pnpm exec vitest run <pattern>` from the repo root (`pnpm --filter … test` does not work). Also run `pnpm typecheck` and `pnpm lint` before each commit.
- Conventional Commits, one logical change each; end each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## File map

| File                                                          | Status | Responsibility                                                                                                |
| ------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/lib/components/reader/ExtractionNotice.svelte`  | modify | optional `onDelete` → Delete button on failed                                                                 |
| `apps/web/src/routes/read/[id]/+page.svelte`                  | modify | wire Delete; sentence-case confirm; swap tag logic for the controller; mount `ArticleTags` / `TagPickerSheet` |
| `apps/web/src/lib/tags/actions.ts`                            | create | PocketBase IO for tags                                                                                        |
| `apps/web/src/lib/tags/picker-rows.ts`                        | create | pure: which rows the picker shows, and in what order                                                          |
| `apps/web/src/lib/tags/tags-controller.svelte.ts`             | create | reader tag state, optimistic toggle/create, revert + error                                                    |
| `apps/web/src/lib/components/tags/TagLine.svelte`             | create | display-only `#tag` line                                                                                      |
| `apps/web/src/lib/components/tags/TagPicker.svelte`           | create | search + tick list + create                                                                                   |
| `apps/web/src/lib/components/tags/TagPickerSheet.svelte`      | create | phone: `BottomSheet` + `TagPicker`                                                                            |
| `apps/web/src/lib/components/reader/ArticleTags.svelte`       | create | reader: `TagLine` + `+ Tag` trigger + desktop popover                                                         |
| `apps/web/src/lib/components/ui/BottomSheet.svelte`           | modify | optional `doneLabel` (ink button instead of ×)                                                                |
| `apps/web/src/lib/components/ui/command/command-input.svelte` | modify | `variant: "pill" \| "bar"`                                                                                    |
| `apps/web/src/lib/components/ui/command/command-item.svelte`  | modify | `indicator?: boolean`                                                                                         |
| `apps/web/src/lib/components/reader/ArticleMeta.svelte`       | modify | tags become a snippet slot                                                                                    |
| `apps/web/src/lib/components/reader/ReaderMoreSheet.svelte`   | modify | one "Tags" row opening the picker sheet                                                                       |
| `apps/web/src/lib/components/ArticleCard.svelte`              | modify | `TagLine max={3}`                                                                                             |
| `apps/web/src/lib/components/ui/badge/badge.svelte`           | modify | drop the `tag` variant                                                                                        |
| `apps/web/src/routes/dev/components/sections/Controls.svelte` | modify | show `TagLine` instead of `Badge variant="tag"`                                                               |
| `apps/web/src/lib/components/TagEditor.svelte` (+ test)       | delete | replaced                                                                                                      |

---

### Task 1: Delete on a failed article (#32)

**Files:**

- Modify: `apps/web/src/lib/components/reader/ExtractionNotice.svelte`
- Modify: `apps/web/src/lib/components/reader/ExtractionNotice.test.ts`
- Modify: `apps/web/src/routes/read/[id]/+page.svelte` (the failed `<ExtractionNotice>` near line 633; the `<ConfirmAction>` near line 679)
- Modify: `apps/web/src/routes/read/[id]/page.test.ts`

**Interfaces:**

- Produces: `ExtractionNotice` prop `onDelete?: () => void`.

- [x] **Step 1: Write the failing component tests.** Append to `ExtractionNotice.test.ts` inside the `describe`:

```ts
it("offers Delete last on a failed page when it can delete", async () => {
  const onDelete = vi.fn();
  render(ExtractionNotice, {
    status: "failed",
    reason: null,
    originalUrl: "https://example.com/p",
    onRetry: vi.fn(),
    onDelete,
  });
  const actions = screen
    .getAllByRole("button")
    .concat(screen.getAllByRole("link"))
    .map((el) => el.textContent?.trim());
  expect(actions).toContain("Delete");
  const del = screen.getByRole("button", { name: /Delete/ });
  // Last in the row: after Retry and Open original.
  const row = del.parentElement!;
  expect(row.lastElementChild).toBe(del);
  await fireEvent.click(del);
  expect(onDelete).toHaveBeenCalled();
});

it("never offers Delete on a partial page", () => {
  render(ExtractionNotice, {
    status: "partial",
    reason: null,
    originalUrl: "https://example.com/p",
    onDelete: vi.fn(),
  });
  expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
});
```

- [x] **Step 2: Run, confirm the first fails.** `pnpm exec vitest run ExtractionNotice` → the Delete test fails (no button). The partial test passes already; that's fine, it guards the boundary.

- [x] **Step 3: Implement.** In `ExtractionNotice.svelte`:

```svelte
import {(TriangleAlert, RotateCw, ExternalLink, Trash2)} from "@lucide/svelte";
```

Add `onDelete` to the props destructure and the type (`onDelete?: () => void;`). Inside `.acts`, after the Open original block:

```svelte
{#if onDelete}
  <Button variant="destructive" size="sm" onclick={onDelete}>
    <Trash2 aria-hidden="true" /> Delete
  </Button>
{/if}
```

- [x] **Step 4: Run.** `pnpm exec vitest run ExtractionNotice` → all PASS.

- [x] **Step 5: Write the failing page test.** In `page.test.ts`, inside `describe("reader page — extraction states")`, add:

```ts
it("deletes a failed article from its notice, after confirming", async () => {
  articleGetOne.mockResolvedValue(failed("Blocked by paywall"));
  render(ReaderPage);
  await fireEvent.click(await screen.findByRole("button", { name: /Delete/ }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText("Delete this article?")).toBeInTheDocument();
  await fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(articleDelete).toHaveBeenCalledWith("art1"));
  expect(goto).toHaveBeenCalled();
});
```

The existing tests that confirm a delete click `getByRole("button", { name: "delete" })` (around lines 229, 272 and 312). Change each to look inside the dialog, so the new sentence-case label doesn't collide with the More sheet's "Delete" row:

```ts
await fireEvent.click(
  within(await screen.findByRole("alertdialog")).getByRole("button", {
    name: "Delete",
  }),
);
```

- [x] **Step 6: Run, confirm failure.** `pnpm exec vitest run "read/\[id\]/page"` → the new test fails (no Delete on the notice), and the three edited tests fail (the label is still lowercase "delete").

- [x] **Step 7: Implement in `+page.svelte`.** On the failed notice:

```svelte
<ExtractionNotice
  status="failed"
  reason={failureReason}
  {originalUrl}
  onRetry={retry}
  onDelete={() => (confirmingDelete = true)}
/>
```

And the confirm copy:

```svelte
<ConfirmAction
  open={confirmingDelete}
  title="Delete this article?"
  confirmLabel="Delete"
  cancelLabel="Cancel"
  message="This can't be undone."
  onConfirm={confirmDelete}
  onCancel={() => (confirmingDelete = false)}
/>
```

- [x] **Step 8: Run.** `pnpm exec vitest run "read/\[id\]/page" ExtractionNotice ConfirmAction` → PASS. Then `pnpm typecheck && pnpm lint`.

- [x] **Step 9: Commit.**

```bash
git add apps/web/src/lib/components/reader/ExtractionNotice.svelte apps/web/src/lib/components/reader/ExtractionNotice.test.ts "apps/web/src/routes/read/[id]/+page.svelte" "apps/web/src/routes/read/[id]/page.test.ts"
git commit -m "feat(web): delete a failed article from the reader

The failed notice offers Retry, Open original and Delete. Delete opens
the reader's existing confirm, now in sentence case.

Closes #32

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Tags IO module

**Files:**

- Create: `apps/web/src/lib/tags/actions.ts`
- Create: `apps/web/src/lib/tags/actions.test.ts`

**Interfaces:**

- Produces (exact):

```ts
export type ArticleTag = { id: string; name: string; linkId: string };
export type TagOption = { id: string; name: string; count: number };
export function loadArticleTags(
  pb: PocketBase,
  articleId: string,
): Promise<ArticleTag[]>;
export function loadTagOptions(pb: PocketBase): Promise<TagOption[]>;
export function findOrCreateTag(
  pb: PocketBase,
  name: string,
): Promise<{ id: string; name: string }>;
export function linkTag(
  pb: PocketBase,
  articleId: string,
  tagId: string,
): Promise<string>; // returns the link id
export function unlinkTag(pb: PocketBase, linkId: string): Promise<void>;
```

- [x] **Step 1: Write the failing tests** in `actions.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";
import { ClientResponseError } from "pocketbase";
import {
  loadArticleTags,
  loadTagOptions,
  findOrCreateTag,
  linkTag,
  unlinkTag,
} from "./actions.js";

type Coll = Record<string, ReturnType<typeof vi.fn>>;
function fakePb(cols: Record<string, Coll>, uid: string | null = "u1") {
  return {
    authStore: { model: uid ? { id: uid } : null },
    filter: (raw: string, params: Record<string, unknown>) =>
      `${raw} ${JSON.stringify(params)}`,
    collection: (name: string) => cols[name]!,
  } as never;
}
const notFound = () =>
  new ClientResponseError({ status: 404, response: {}, url: "" });

describe("tags actions", () => {
  it("loads an article's manual tags with their link ids", async () => {
    const getFullList = vi
      .fn()
      .mockResolvedValue([
        { id: "l1", expand: { tag: { id: "t1", name: "optics" } } },
      ]);
    const tags = await loadArticleTags(
      fakePb({ article_tags: { getFullList } }),
      "a1",
    );
    expect(tags).toEqual([{ id: "t1", name: "optics", linkId: "l1" }]);
    const opts = getFullList.mock.calls[0]![0];
    expect(opts.expand).toBe("tag");
    expect(opts.filter).toContain('"src":"manual"');
    expect(opts.filter).toContain('"id":"a1"');
  });

  it("counts how many articles use each tag, manual links only", async () => {
    const tags = {
      getFullList: vi.fn().mockResolvedValue([
        { id: "t1", name: "optics" },
        { id: "t2", name: "history" },
        { id: "t3", name: "unused" },
      ]),
    };
    const links = {
      getFullList: vi
        .fn()
        .mockResolvedValue([{ tag: "t1" }, { tag: "t1" }, { tag: "t2" }]),
    };
    const out = await loadTagOptions(fakePb({ tags, article_tags: links }));
    expect(out).toEqual([
      { id: "t1", name: "optics", count: 2 },
      { id: "t2", name: "history", count: 1 },
      { id: "t3", name: "unused", count: 0 },
    ]);
    const linkOpts = links.getFullList.mock.calls[0]![0];
    expect(linkOpts.fields).toBe("tag");
    expect(linkOpts.filter).toContain('"src":"manual"');
  });

  it("reuses a tag whose slug already exists", async () => {
    const tags = {
      getFirstListItem: vi.fn().mockResolvedValue({ id: "t1", name: "Optics" }),
      create: vi.fn(),
    };
    const tag = await findOrCreateTag(fakePb({ tags }), "optics ");
    expect(tag).toEqual({ id: "t1", name: "Optics" });
    expect(tags.create).not.toHaveBeenCalled();
    expect(tags.getFirstListItem.mock.calls[0]![0]).toContain(
      '"slug":"optics"',
    );
  });

  it("creates a tag, keeping the typed case, when none matches", async () => {
    const tags = {
      getFirstListItem: vi.fn().mockRejectedValue(notFound()),
      create: vi.fn().mockResolvedValue({ id: "t9", name: "Fluid Dynamics" }),
    };
    const tag = await findOrCreateTag(fakePb({ tags }), "Fluid Dynamics");
    expect(tag).toEqual({ id: "t9", name: "Fluid Dynamics" });
    expect(tags.create).toHaveBeenCalledWith({
      user: "u1",
      name: "Fluid Dynamics",
      slug: "fluid-dynamics",
    });
  });

  it("rethrows a lookup failure that is not a 404", async () => {
    const tags = {
      getFirstListItem: vi
        .fn()
        .mockRejectedValue(
          new ClientResponseError({ status: 500, response: {}, url: "" }),
        ),
      create: vi.fn(),
    };
    await expect(findOrCreateTag(fakePb({ tags }), "x")).rejects.toThrow();
    expect(tags.create).not.toHaveBeenCalled();
  });

  it("refuses a name with no usable slug", async () => {
    const tags = { getFirstListItem: vi.fn(), create: vi.fn() };
    await expect(findOrCreateTag(fakePb({ tags }), "  !! ")).rejects.toThrow();
  });

  it("links a tag as manual and returns the link id", async () => {
    const create = vi.fn().mockResolvedValue({ id: "l7" });
    const id = await linkTag(fakePb({ article_tags: { create } }), "a1", "t1");
    expect(id).toBe("l7");
    expect(create).toHaveBeenCalledWith({
      article: "a1",
      tag: "t1",
      source: "manual",
      confidence: 1,
    });
  });

  it("unlinks by link id", async () => {
    const del = vi.fn().mockResolvedValue(undefined);
    await unlinkTag(fakePb({ article_tags: { delete: del } }), "l7");
    expect(del).toHaveBeenCalledWith("l7");
  });
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run lib/tags/actions` → FAIL (module not found).

- [x] **Step 3: Implement** `actions.ts`:

```ts
import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import { slugify } from "@readmepls/core";

// Reader-side tag IO. Only manual tags are read or written here; AI tags
// stay read-only and never show in the reader. API rules scope `tags` and
// `article_tags` to the signed-in user, so no user filter is needed.

export type ArticleTag = { id: string; name: string; linkId: string };
export type TagOption = { id: string; name: string; count: number };

const MANUAL = "manual";

export async function loadArticleTags(
  pb: PocketBase,
  articleId: string,
): Promise<ArticleTag[]> {
  const links = await pb.collection("article_tags").getFullList({
    filter: pb.filter("article = {:id} && source = {:src}", {
      id: articleId,
      src: MANUAL,
    }),
    expand: "tag",
  });
  return links.map((l) => ({
    id: l.expand!.tag.id as string,
    name: l.expand!.tag.name as string,
    linkId: l.id,
  }));
}

/** Every tag of the user's, with how many articles carry it by hand. One pass
 *  over the link rows, counted here: a personal library is small enough. */
export async function loadTagOptions(pb: PocketBase): Promise<TagOption[]> {
  const [tags, links] = await Promise.all([
    pb.collection("tags").getFullList({ fields: "id,name" }),
    pb.collection("article_tags").getFullList({
      filter: pb.filter("source = {:src}", { src: MANUAL }),
      fields: "tag",
    }),
  ]);
  const counts = new Map<string, number>();
  for (const l of links) {
    const id = l.tag as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return tags.map((t) => ({
    id: t.id,
    name: t.name as string,
    count: counts.get(t.id) ?? 0,
  }));
}

/** Find the user's tag by slug, or create it with the name as typed. */
export async function findOrCreateTag(
  pb: PocketBase,
  name: string,
): Promise<{ id: string; name: string }> {
  const trimmed = name.trim();
  const slug = slugify(trimmed);
  if (!slug) throw new Error("tag name has no letters or digits");
  try {
    const t = await pb
      .collection("tags")
      .getFirstListItem(pb.filter("slug = {:slug}", { slug }));
    return { id: t.id, name: t.name as string };
  } catch (e) {
    if (!(e instanceof ClientResponseError && e.status === 404)) throw e;
  }
  const uid = pb.authStore.model?.id as string | undefined;
  if (!uid) throw new Error("not signed in");
  const t = await pb
    .collection("tags")
    .create({ user: uid, name: trimmed, slug });
  return { id: t.id, name: t.name as string };
}

export async function linkTag(
  pb: PocketBase,
  articleId: string,
  tagId: string,
): Promise<string> {
  const link = await pb.collection("article_tags").create({
    article: articleId,
    tag: tagId,
    source: MANUAL,
    confidence: 1,
  });
  return link.id;
}

export async function unlinkTag(pb: PocketBase, linkId: string): Promise<void> {
  await pb.collection("article_tags").delete(linkId);
}
```

- [x] **Step 4: Run.** `pnpm exec vitest run lib/tags/actions` → PASS. Then `pnpm typecheck`.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/tags/actions.ts apps/web/src/lib/tags/actions.test.ts
git commit -m "feat(web): tags IO module with per-tag article counts

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: `pickerRows` — what the picker lists

**Files:**

- Create: `apps/web/src/lib/tags/picker-rows.ts`
- Create: `apps/web/src/lib/tags/picker-rows.test.ts`

**Interfaces:**

- Consumes: `TagOption` from Task 2.
- Produces:

```ts
export type PickerRows = {
  onArticle: TagOption[]; // ticked rows, in the article's order
  others: TagOption[]; // unticked rows
  create: string | null; // trimmed query to offer as "Create …", or null
  preferred: string | null; // Command value Enter should act on: a tag id, CREATE_VALUE, or null
};
export const CREATE_VALUE = "__create__";
export function pickerRows(
  query: string,
  onArticle: TagOption[],
  all: TagOption[],
): PickerRows;
```

- [x] **Step 1: Write the failing tests** in `picker-rows.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { pickerRows, CREATE_VALUE } from "./picker-rows.js";

const t = (id: string, name: string, count: number) => ({ id, name, count });
const optics = t("t1", "optics", 4);
const turbulence = t("t2", "turbulence", 7);
const fluid = t("t3", "fluid dynamics", 12);
const fluids101 = t("t4", "fluids-101", 3);
const reflux = t("t5", "reflux", 20);
const history = t("t6", "history", 9);
const all = [optics, turbulence, fluid, fluids101, reflux, history];
const onArticle = [optics, turbulence];

describe("pickerRows", () => {
  it("with no query: the article's tags, then the rest by count", () => {
    const r = pickerRows("", onArticle, all);
    expect(r.onArticle).toEqual([optics, turbulence]);
    expect(r.others.map((o) => o.name)).toEqual([
      "reflux",
      "fluid dynamics",
      "history",
      "fluids-101",
    ]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBeNull();
  });

  it("filters both groups by the query, names that start with it first", () => {
    const r = pickerRows("flu", onArticle, all);
    expect(r.others.map((o) => o.name)).toEqual([
      "fluid dynamics",
      "fluids-101",
      "reflux",
    ]);
    expect(r.onArticle).toEqual([]);
  });

  it("offers to create a query no tag matches by slug", () => {
    const r = pickerRows("  flu ", onArticle, all);
    expect(r.create).toBe("flu");
    expect(r.preferred).toBe(CREATE_VALUE);
  });

  it("prefers the exact match and offers no create", () => {
    const r = pickerRows("Fluid Dynamics", onArticle, all);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t3");
  });

  it("matches an exact tag already on the article", () => {
    const r = pickerRows("OPTICS", onArticle, all);
    expect(r.onArticle).toEqual([optics]);
    expect(r.create).toBeNull();
    expect(r.preferred).toBe("t1");
  });

  it("offers nothing to create for a query with no letters or digits", () => {
    const r = pickerRows("!!", onArticle, all);
    expect(r.create).toBeNull();
    expect(r.preferred).toBeNull();
  });

  it("breaks count ties by name", () => {
    const a = t("a", "beta", 1);
    const b = t("b", "alpha", 1);
    expect(pickerRows("", [], [a, b]).others).toEqual([b, a]);
  });
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run picker-rows` → FAIL (module not found).

- [x] **Step 3: Implement** `picker-rows.ts`:

```ts
import { slugify } from "@readmepls/core";
import type { TagOption } from "./actions.js";

export const CREATE_VALUE = "__create__";

export type PickerRows = {
  onArticle: TagOption[];
  others: TagOption[];
  create: string | null;
  preferred: string | null;
};

const byCountThenName = (a: TagOption, b: TagOption) =>
  b.count - a.count || a.name.localeCompare(b.name);

/** What the tag picker lists for a query. Ticked tags keep the article's
 *  order; the rest rank prefix matches first, then by use. Enter acts on
 *  `preferred`: the exact (same-slug) tag, else "Create". */
export function pickerRows(
  query: string,
  onArticle: TagOption[],
  all: TagOption[],
): PickerRows {
  const q = query.trim();
  const ql = q.toLowerCase();
  const ticked = new Set(onArticle.map((t) => t.id));
  const rest = all.filter((t) => !ticked.has(t.id));

  if (!q) {
    return {
      onArticle,
      others: [...rest].sort(byCountThenName),
      create: null,
      preferred: null,
    };
  }

  const matches = (t: TagOption) => t.name.toLowerCase().includes(ql);
  const starts = (t: TagOption) => t.name.toLowerCase().startsWith(ql);
  const rank = (a: TagOption, b: TagOption) =>
    Number(starts(b)) - Number(starts(a)) || byCountThenName(a, b);

  const slug = slugify(q);
  const exact = slug
    ? [...onArticle, ...rest].find((t) => slugify(t.name) === slug)
    : undefined;
  const create = slug && !exact ? q : null;

  return {
    onArticle: onArticle.filter(matches),
    others: rest.filter(matches).sort(rank),
    create,
    preferred: exact ? exact.id : create ? CREATE_VALUE : null,
  };
}
```

- [x] **Step 4: Run.** `pnpm exec vitest run picker-rows` → PASS.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/tags/picker-rows.ts apps/web/src/lib/tags/picker-rows.test.ts
git commit -m "feat(web): pure ordering and create rules for the tag picker

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `ArticleTagsController` — reader tag state

**Files:**

- Create: `apps/web/src/lib/tags/tags-controller.svelte.ts`
- Create: `apps/web/src/lib/tags/tags-controller.test.ts`

**Interfaces:**

- Consumes: Task 2's `actions.ts` functions and types.
- Produces:

```ts
export const TAG_SAVE_ERROR = "Couldn't save that tag. Try again.";
export class ArticleTagsController {
  onArticle: ArticleTag[]; // $state
  all: TagOption[] | null; // $state; null until loadAll()
  loading: boolean; // $state; true while loadAll() runs
  error: string | null; // $state
  constructor(pb: PocketBase);
  get names(): string[];
  get onArticleOptions(): TagOption[]; // onArticle with counts from `all` (count 1 if unknown)
  load(articleId: string): Promise<void>;
  loadAll(): Promise<void>; // no-op once loaded or while loading
  toggle(tag: { id: string; name: string }, on: boolean): Promise<void>;
  create(name: string): Promise<void>;
  clearError(): void;
}
```

- [x] **Step 1: Write the failing tests** in `tags-controller.test.ts`. Mock the IO module so the tests cover state only:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./actions.js", () => ({
  loadArticleTags: vi.fn(),
  loadTagOptions: vi.fn(),
  findOrCreateTag: vi.fn(),
  linkTag: vi.fn(),
  unlinkTag: vi.fn(),
}));

import * as io from "./actions.js";
import {
  ArticleTagsController,
  TAG_SAVE_ERROR,
} from "./tags-controller.svelte.js";

const pb = {} as never;
const m = vi.mocked(io);

async function ready() {
  m.loadArticleTags.mockResolvedValue([
    { id: "t1", name: "optics", linkId: "l1" },
  ]);
  m.loadTagOptions.mockResolvedValue([
    { id: "t1", name: "optics", count: 4 },
    { id: "t2", name: "history", count: 9 },
  ]);
  const c = new ArticleTagsController(pb);
  await c.load("a1");
  await c.loadAll();
  return c;
}

describe("ArticleTagsController", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads the article's tags and, on demand, every tag with counts", async () => {
    const c = await ready();
    expect(c.names).toEqual(["optics"]);
    expect(c.onArticleOptions).toEqual([
      { id: "t1", name: "optics", count: 4 },
    ]);
    expect(c.all).toHaveLength(2);
    await c.loadAll();
    expect(m.loadTagOptions).toHaveBeenCalledTimes(1);
  });

  it("ticks a tag at once, then saves it", async () => {
    const c = await ready();
    let resolve!: (id: string) => void;
    m.linkTag.mockReturnValue(new Promise((r) => (resolve = r)));
    const done = c.toggle({ id: "t2", name: "history" }, true);
    expect(c.names).toEqual(["optics", "history"]);
    expect(c.all!.find((t) => t.id === "t2")!.count).toBe(10);
    resolve("l2");
    await done;
    expect(c.onArticle[1]).toEqual({ id: "t2", name: "history", linkId: "l2" });
    expect(m.linkTag).toHaveBeenCalledWith(pb, "a1", "t2");
  });

  it("reverts a failed tick and says so", async () => {
    const c = await ready();
    m.linkTag.mockRejectedValue(new Error("nope"));
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.names).toEqual(["optics"]);
    expect(c.all!.find((t) => t.id === "t2")!.count).toBe(9);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });

  it("unticks at once and puts the tag back if that fails", async () => {
    const c = await ready();
    m.unlinkTag.mockRejectedValue(new Error("nope"));
    const done = c.toggle({ id: "t1", name: "optics" }, false);
    expect(c.names).toEqual([]);
    await done;
    expect(c.names).toEqual(["optics"]);
    expect(c.all!.find((t) => t.id === "t1")!.count).toBe(4);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });

  it("clears the error on the next success", async () => {
    const c = await ready();
    m.linkTag.mockRejectedValueOnce(new Error("nope")).mockResolvedValue("l2");
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.error).toBe(TAG_SAVE_ERROR);
    await c.toggle({ id: "t2", name: "history" }, true);
    expect(c.error).toBeNull();
  });

  it("creates a new tag and ticks it", async () => {
    const c = await ready();
    m.findOrCreateTag.mockResolvedValue({ id: "t9", name: "Fluids" });
    m.linkTag.mockResolvedValue("l9");
    await c.create("Fluids");
    expect(c.names).toEqual(["optics", "Fluids"]);
    expect(c.all!.find((t) => t.id === "t9")).toEqual({
      id: "t9",
      name: "Fluids",
      count: 1,
    });
  });

  it("ticks an existing tag instead of creating a same-slug twin", async () => {
    const c = await ready();
    m.linkTag.mockResolvedValue("l2");
    await c.create("History");
    expect(m.findOrCreateTag).not.toHaveBeenCalled();
    expect(c.names).toEqual(["optics", "history"]);
  });

  it("does nothing when asked to tick a tag that is already on", async () => {
    const c = await ready();
    await c.toggle({ id: "t1", name: "optics" }, true);
    expect(m.linkTag).not.toHaveBeenCalled();
  });

  it("reports a failed create", async () => {
    const c = await ready();
    m.findOrCreateTag.mockRejectedValue(new Error("nope"));
    await c.create("Fluids");
    expect(c.names).toEqual(["optics"]);
    expect(c.error).toBe(TAG_SAVE_ERROR);
  });
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run tags-controller` → FAIL (module not found).

- [x] **Step 3: Implement** `tags-controller.svelte.ts`:

```ts
import type PocketBase from "pocketbase";
import { slugify } from "@readmepls/core";
import {
  loadArticleTags,
  loadTagOptions,
  findOrCreateTag,
  linkTag,
  unlinkTag,
  type ArticleTag,
  type TagOption,
} from "./actions.js";

export const TAG_SAVE_ERROR = "Couldn't save that tag. Try again.";

/** The reader's tag state. Changes show at once and save in the background;
 *  a failed save puts things back and sets `error`. */
export class ArticleTagsController {
  onArticle = $state<ArticleTag[]>([]);
  all = $state<TagOption[] | null>(null);
  loading = $state(false);
  error = $state<string | null>(null);
  #articleId = "";

  constructor(private pb: PocketBase) {}

  get names(): string[] {
    return this.onArticle.map((t) => t.name);
  }

  get onArticleOptions(): TagOption[] {
    const counts = new Map((this.all ?? []).map((t) => [t.id, t.count]));
    return this.onArticle.map((t) => ({
      id: t.id,
      name: t.name,
      count: counts.get(t.id) ?? 1,
    }));
  }

  async load(articleId: string): Promise<void> {
    this.#articleId = articleId;
    this.onArticle = await loadArticleTags(this.pb, articleId);
  }

  async loadAll(): Promise<void> {
    if (this.all || this.loading) return;
    this.loading = true;
    try {
      this.all = await loadTagOptions(this.pb);
    } finally {
      this.loading = false;
    }
  }

  clearError(): void {
    this.error = null;
  }

  #bump(id: string, by: number) {
    const t = this.all?.find((o) => o.id === id);
    if (t) t.count = Math.max(0, t.count + by);
  }

  async toggle(tag: { id: string; name: string }, on: boolean): Promise<void> {
    const has = this.onArticle.some((t) => t.id === tag.id);
    if (on === has) return;
    if (on) {
      this.onArticle.push({ id: tag.id, name: tag.name, linkId: "" });
      this.#bump(tag.id, 1);
      try {
        const linkId = await linkTag(this.pb, this.#articleId, tag.id);
        const row = this.onArticle.find((t) => t.id === tag.id);
        if (row) row.linkId = linkId;
        this.error = null;
      } catch {
        this.onArticle = this.onArticle.filter((t) => t.id !== tag.id);
        this.#bump(tag.id, -1);
        this.error = TAG_SAVE_ERROR;
      }
      return;
    }
    const at = this.onArticle.findIndex((t) => t.id === tag.id);
    const [removed] = this.onArticle.splice(at, 1);
    this.#bump(tag.id, -1);
    try {
      await unlinkTag(this.pb, removed!.linkId);
      this.error = null;
    } catch {
      this.onArticle.splice(at, 0, removed!);
      this.#bump(tag.id, 1);
      this.error = TAG_SAVE_ERROR;
    }
  }

  async create(name: string): Promise<void> {
    const slug = slugify(name.trim());
    if (!slug) return;
    const known = (this.all ?? []).find((t) => slugify(t.name) === slug);
    if (known) return this.toggle(known, true);
    try {
      const tag = await findOrCreateTag(this.pb, name);
      if (this.all && !this.all.some((t) => t.id === tag.id)) {
        this.all.push({ id: tag.id, name: tag.name, count: 0 });
      }
      await this.toggle(tag, true);
    } catch {
      this.error = TAG_SAVE_ERROR;
    }
  }
}
```

Note: `private pb` in a constructor parameter is fine in a `.svelte.ts` class. If the Svelte compiler rejects parameter properties, use `#pb` and assign it in the constructor instead.

- [x] **Step 4: Run.** `pnpm exec vitest run tags-controller` → PASS. Then `pnpm typecheck`.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/tags/tags-controller.svelte.ts apps/web/src/lib/tags/tags-controller.test.ts
git commit -m "feat(web): reader tag state with instant ticks and revert on failure

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: `TagLine` — the shared display

**Files:**

- Create: `apps/web/src/lib/components/tags/TagLine.svelte`
- Create: `apps/web/src/lib/components/tags/TagLine.test.ts`

**Interfaces:**

- Produces: `TagLine` props `{ names: string[]; max?: number; onTagClick?: () => void; trailing?: Snippet }`. With `onTagClick`, each tag is a button; without it, a span.

- [x] **Step 1: Write the failing tests:**

```ts
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import TagLine from "./TagLine.svelte";

const trailing = createRawSnippet(() => ({
  render: () => `<button>Tag</button>`,
}));

describe("TagLine", () => {
  it("writes each tag as #name, with the # hidden from screen readers", () => {
    const { container } = render(TagLine, { names: ["optics", "turbulence"] });
    expect(container.textContent?.replace(/\s+/g, "")).toBe(
      "#optics#turbulence",
    );
    const hashes = container.querySelectorAll('[aria-hidden="true"]');
    expect([...hashes].map((h) => h.textContent)).toEqual(["#", "#"]);
  });

  it("collapses tags past max into +N", () => {
    render(TagLine, { names: ["a", "b", "c", "d", "e"], max: 3 });
    expect(screen.getByText("c")).toBeInTheDocument();
    expect(screen.queryByText("d")).toBeNull();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("renders a trailing trigger after the tags", () => {
    render(TagLine, { names: ["optics"], trailing });
    expect(screen.getByRole("button", { name: "Tag" })).toBeInTheDocument();
  });

  it("makes tags buttons when they open something", async () => {
    const onTagClick = vi.fn();
    render(TagLine, { names: ["optics"], onTagClick });
    await fireEvent.click(screen.getByRole("button", { name: "optics" }));
    expect(onTagClick).toHaveBeenCalled();
  });

  it("renders nothing with no tags and no trailing", () => {
    const { container } = render(TagLine, { names: [] });
    expect(container.querySelector('[data-slot="tag-line"]')).toBeNull();
  });
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run TagLine` → FAIL.

- [x] **Step 3: Implement** `TagLine.svelte`:

```svelte
<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    names,
    max,
    onTagClick,
    trailing,
  }: {
    names: string[];
    max?: number;
    /** Tags become buttons that call this (the reader opens its picker). */
    onTagClick?: () => void;
    trailing?: Snippet;
  } = $props();

  const shown = $derived(max === undefined ? names : names.slice(0, max));
  const hidden = $derived(names.length - shown.length);
</script>

{#if names.length || trailing}
  <div class="tag-line" data-slot="tag-line">
    {#each shown as name (name)}
      {#if onTagClick}
        <button class="tag" onclick={onTagClick}
          ><span class="hash" aria-hidden="true">#</span>{name}</button
        >
      {:else}
        <span class="tag"
          ><span class="hash" aria-hidden="true">#</span>{name}</span
        >
      {/if}
    {/each}
    {#if hidden > 0}<span class="more">+{hidden}</span>{/if}
    {#if trailing}{@render trailing()}{/if}
  </div>
{/if}

<style>
  /* Tags speak in the meta's voice: small, plain text, no pills. */
  .tag-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-3);
    row-gap: var(--space-1);
    font-family: var(--font-ui);
    font-size: var(--text-sm);
    color: var(--color-text);
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  /* 44px tap target without a visible pill, like the meta's Open original. */
  button.tag {
    position: relative;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
    border-radius: var(--radius-sm);
  }
  button.tag:focus-visible {
    outline: var(--focus-ring-width) solid var(--color-ring);
    outline-offset: var(--focus-ring-offset);
  }
  .hash,
  .more {
    color: var(--color-text-muted);
  }
  .more {
    font-variant-numeric: tabular-nums;
  }
</style>
```

- [x] **Step 4: Run.** `pnpm exec vitest run TagLine` → PASS.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/components/tags/TagLine.svelte apps/web/src/lib/components/tags/TagLine.test.ts
git commit -m "feat(web): TagLine, the shared #tag display

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Primitive hooks — command input `variant`, command item `indicator`, sheet `doneLabel`

**Files:**

- Modify: `apps/web/src/lib/components/ui/command/command-input.svelte`
- Modify: `apps/web/src/lib/components/ui/command/command-item.svelte`
- Modify: `apps/web/src/lib/components/ui/BottomSheet.svelte`
- Create: `apps/web/src/lib/components/ui/command/command.test.ts`
- Modify: `apps/web/src/lib/components/ui/BottomSheet.test.ts`

**Interfaces:**

- Produces:
  - `Command.Input` prop `variant?: "pill" | "bar"`, default `"pill"`, so `SearchPalette` is unchanged. `"bar"` is a full-width 44px row with a bottom hairline and no fill.
  - `Command.Item` prop `indicator?: boolean`, default `true`. `false` omits the trailing check icon.
  - `BottomSheet` prop `doneLabel?: string`. When set, the header shows an ink `Button size="sm"` with that label instead of the × button.

- [x] **Step 1: Write the failing tests.** Create `command.test.ts`. It needs a host component because `Command.Input` and `Command.Item` must live inside `Command.Root`. Create `apps/web/src/lib/components/ui/command/CommandHost.test.svelte`:

```svelte
<script lang="ts">
  import * as Command from "./index.js";
  let {
    variant,
    indicator,
  }: { variant?: "pill" | "bar"; indicator?: boolean } = $props();
</script>

<Command.Root>
  <Command.Input {variant} placeholder="Find" />
  <Command.List>
    <Command.Item value="a" {indicator}>Alpha</Command.Item>
  </Command.List>
</Command.Root>
```

```ts
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/svelte";
import CommandHost from "./CommandHost.test.svelte";

const wrapper = (c: HTMLElement) =>
  c.querySelector('[data-slot="command-input-wrapper"]')!;

describe("command primitives", () => {
  it("keeps the pill search by default", () => {
    const { container } = render(CommandHost, {});
    expect(wrapper(container).getAttribute("data-variant")).toBe("pill");
  });

  it("draws the search as a top bar when asked", () => {
    const { container } = render(CommandHost, { variant: "bar" });
    expect(wrapper(container).getAttribute("data-variant")).toBe("bar");
    expect(wrapper(container).className).toContain("border-b");
  });

  it("can drop the trailing check from an item", () => {
    const { container } = render(CommandHost, { indicator: false });
    expect(container.querySelector(".cn-command-item-indicator")).toBeNull();
  });

  it("keeps the trailing check by default", () => {
    const { container } = render(CommandHost, {});
    expect(
      container.querySelector(".cn-command-item-indicator"),
    ).not.toBeNull();
  });
});
```

Append to `BottomSheet.test.ts`:

```ts
it("closes from a Done button instead of × when given doneLabel", async () => {
  const onClose = vi.fn();
  render(BottomSheet, {
    open: true,
    onClose,
    title: "Tags",
    doneLabel: "Done",
  });
  const done = await screen.findByRole("button", { name: "Done" });
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  await fireEvent.click(done);
  expect(onClose).toHaveBeenCalled();
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run ui/command BottomSheet` → the new tests FAIL.

- [x] **Step 3: Implement.** In `command-input.svelte`, add the prop and branch the wrapper:

```svelte
<script lang="ts">
  import { Command as CommandPrimitive } from "bits-ui";
  import { cn } from "$lib/utils.js";
  import * as InputGroup from "$lib/components/ui/input-group/index.js";
  import SearchIcon from "@lucide/svelte/icons/search";

  let {
    ref = $bindable(null),
    class: className,
    value = $bindable(""),
    variant = "pill",
    ...restProps
  }: CommandPrimitive.InputProps & {
    /** pill: a rounded field (search palette, phone sheets). bar: the
     *  popover's top row, full width with a hairline under it. */
    variant?: "pill" | "bar";
  } = $props();
</script>

<div
  data-slot="command-input-wrapper"
  data-variant={variant}
  class={variant === "bar" ? "border-b border-hairline" : "p-1 pb-0"}
>
  <InputGroup.Root
    class={variant === "bar"
      ? "h-11! rounded-none! border-0! bg-transparent! shadow-none! ring-0! *:data-[slot=input-group-addon]:pl-4!"
      : "bg-input/30 h-11! rounded-full! shadow-none! *:data-[slot=input-group-addon]:pl-2!"}
  >
```

The rest of the file is unchanged. In `command-item.svelte`, add `indicator = true` to the props (type: `CommandPrimitive.ItemProps & { indicator?: boolean }`) and wrap the `CheckIcon` in `{#if indicator}…{/if}`. In `BottomSheet.svelte`, add `doneLabel?: string` to the props, and replace the × `Button` with:

```svelte
{#if doneLabel}
  <Button size="sm" onclick={onClose}>{doneLabel}</Button>
{:else}
  <Button variant="ghost" size="icon-sm" aria-label="Close" onclick={onClose}>
    <XIcon />
  </Button>
{/if}
```

- [x] **Step 4: Run.** `pnpm exec vitest run ui/command BottomSheet search-palette` → PASS (`search-palette` confirms the default pill is untouched). Then `pnpm typecheck && pnpm lint`.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/components/ui/command apps/web/src/lib/components/ui/BottomSheet.svelte apps/web/src/lib/components/ui/BottomSheet.test.ts
git commit -m "feat(web): command bar search, optional item check, sheet Done button

Variants on the primitives the tag picker needs, so it composes them
instead of overriding their classes.

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: `TagPicker` — the editor

**Files:**

- Create: `apps/web/src/lib/components/tags/TagPicker.svelte`
- Create: `apps/web/src/lib/components/tags/TagPicker.test.ts`

**Interfaces:**

- Consumes: `pickerRows`, `CREATE_VALUE` (Task 3); `TagOption` (Task 2); `Command.Input` `variant` and `Command.Item` `indicator` (Task 6).
- Produces: `TagPicker` props:

```ts
{
  onArticle: TagOption[];
  all: TagOption[];
  loading: boolean;
  error: string | null;
  variant: "popover" | "sheet";
  onToggle: (tag: TagOption, on: boolean) => void;
  onCreate: (name: string) => void;
}
```

- [x] **Step 1: Write the failing tests:**

```ts
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/svelte";
import TagPicker from "./TagPicker.svelte";

const optics = { id: "t1", name: "optics", count: 4 };
const fluid = { id: "t3", name: "fluid dynamics", count: 12 };
const history = { id: "t6", name: "history", count: 9 };

const props = (over: Record<string, unknown> = {}) => ({
  onArticle: [optics],
  all: [optics, fluid, history],
  loading: false,
  error: null,
  variant: "popover" as const,
  onToggle: vi.fn(),
  onCreate: vi.fn(),
  ...over,
});
const search = () => screen.getByRole("combobox");

describe("TagPicker", () => {
  it("groups the article's tags first, then the rest by count", () => {
    render(TagPicker, props());
    const on = screen.getByRole("group", { name: "On this article" });
    const rest = screen.getByRole("group", { name: "Your tags" });
    expect(
      within(on)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual([expect.stringContaining("optics")]);
    expect(
      within(rest)
        .getAllByRole("option")
        .map((o) => o.textContent?.trim()),
    ).toEqual([
      expect.stringContaining("fluid dynamics"),
      expect.stringContaining("history"),
    ]);
  });

  it("shows each tag's count", () => {
    render(TagPicker, props());
    const row = screen.getByRole("option", { name: /fluid dynamics/ });
    expect(row).toHaveTextContent("12");
  });

  it("marks the article's tags as checked", () => {
    render(TagPicker, props());
    expect(screen.getByRole("option", { name: /optics/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("option", { name: /history/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("toggles a tag on click", async () => {
    const onToggle = vi.fn();
    render(TagPicker, props({ onToggle }));
    await fireEvent.click(screen.getByRole("option", { name: /history/ }));
    expect(onToggle).toHaveBeenCalledWith(history, true);
    await fireEvent.click(screen.getByRole("option", { name: /optics/ }));
    expect(onToggle).toHaveBeenCalledWith(optics, false);
  });

  it("offers Create for a new name and creates on Enter", async () => {
    const onCreate = vi.fn();
    render(TagPicker, props({ onCreate }));
    await fireEvent.input(search(), { target: { value: "flu" } });
    expect(
      screen.getByRole("option", { name: /Create flu/ }),
    ).toBeInTheDocument();
    await fireEvent.keyDown(search(), { key: "Enter" });
    expect(onCreate).toHaveBeenCalledWith("flu");
  });

  it("ticks the exact match on Enter instead of creating", async () => {
    const onToggle = vi.fn();
    const onCreate = vi.fn();
    render(TagPicker, props({ onToggle, onCreate }));
    await fireEvent.input(search(), { target: { value: "History" } });
    expect(screen.queryByRole("option", { name: /Create/ })).toBeNull();
    await fireEvent.keyDown(search(), { key: "Enter" });
    expect(onToggle).toHaveBeenCalledWith(history, true);
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("clears the search after creating", async () => {
    render(TagPicker, props());
    await fireEvent.input(search(), { target: { value: "flu" } });
    await fireEvent.click(screen.getByRole("option", { name: /Create flu/ }));
    expect(search()).toHaveValue("");
  });

  it("invites a first tag when there are none", () => {
    render(TagPicker, props({ onArticle: [], all: [] }));
    expect(search()).toHaveAttribute("placeholder", "Create your first tag");
  });

  it("shows the save error", () => {
    render(TagPicker, props({ error: "Couldn't save that tag. Try again." }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Couldn't save that tag. Try again.",
    );
  });

  it("shows a skeleton while loading, with the search still usable", () => {
    const { container } = render(TagPicker, props({ loading: true, all: [] }));
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull();
    expect(search()).not.toBeDisabled();
  });

  it("uses the bar search in a popover and the pill in a sheet", () => {
    const { container, unmount } = render(TagPicker, props());
    expect(
      container.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "bar");
    unmount();
    const sheet = render(TagPicker, props({ variant: "sheet" }));
    expect(
      sheet.container.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "pill");
  });
});
```

If the bits-ui Command input does not expose `role="combobox"` in jsdom, query it with `screen.getByPlaceholderText(/tag/i)` instead. Check the rendered DOM once, then pick one helper and use it everywhere.

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run TagPicker` → FAIL.

- [x] **Step 3: Implement** `TagPicker.svelte`:

```svelte
<script lang="ts">
  import * as Command from "$lib/components/ui/command";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { Check, Plus } from "@lucide/svelte";
  import { pickerRows, CREATE_VALUE } from "$lib/tags/picker-rows.js";
  import type { TagOption } from "$lib/tags/actions.js";

  let {
    onArticle,
    all,
    loading,
    error,
    variant,
    onToggle,
    onCreate,
  }: {
    onArticle: TagOption[];
    all: TagOption[];
    loading: boolean;
    error: string | null;
    variant: "popover" | "sheet";
    onToggle: (tag: TagOption, on: boolean) => void;
    onCreate: (name: string) => void;
  } = $props();

  let query = $state("");
  // The highlighted row. Enter acts on it, so we steer it to the exact match
  // or to "Create" whenever the query changes. Arrow keys still move it.
  let highlighted = $state("");
  const rows = $derived(pickerRows(query, onArticle, all));
  $effect(() => {
    highlighted = rows.preferred ?? "";
  });

  function select(tag: TagOption, on: boolean) {
    onToggle(tag, on);
  }
  function create() {
    if (!rows.create) return;
    onCreate(rows.create);
    query = "";
  }
</script>

{#snippet row(tag: TagOption, on: boolean)}
  <Command.Item
    value={tag.id}
    indicator={false}
    aria-checked={on}
    onSelect={() => select(tag, !on)}
    class="tag-row"
  >
    <span class="box" data-on={on} aria-hidden="true">
      {#if on}<Check />{/if}
    </span>
    <span class="name">{tag.name}</span>
    <span class="count">{tag.count}</span>
  </Command.Item>
{/snippet}

<Command.Root
  shouldFilter={false}
  bind:value={highlighted}
  class="tag-picker"
  data-variant={variant}
>
  <Command.Input
    variant={variant === "popover" ? "bar" : "pill"}
    bind:value={query}
    placeholder={all.length || onArticle.length
      ? "Find or create a tag"
      : "Create your first tag"}
    aria-label="Find or create a tag"
  />
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <Command.List class="tag-list">
    {#if loading}
      <div class="loading">
        <Skeleton class="h-4 w-3/4" /><Skeleton class="h-4 w-1/2" />
      </div>
    {:else}
      {#if !query && rows.onArticle.length}
        <Command.Group heading="On this article">
          {#each rows.onArticle as t (t.id)}{@render row(t, true)}{/each}
        </Command.Group>
        {#if rows.others.length}<Command.Separator />{/if}
      {/if}
      {#if rows.others.length || rows.create}
        <Command.Group heading="Your tags">
          {#each rows.others as t (t.id)}{@render row(t, false)}{/each}
          {#if rows.create}
            <Command.Item
              value={CREATE_VALUE}
              indicator={false}
              onSelect={create}
              class="tag-row create"
            >
              <Plus aria-hidden="true" />
              <span>Create <b>{rows.create}</b></span>
            </Command.Item>
          {/if}
        </Command.Group>
      {/if}
      {#if query && rows.onArticle.length}
        <Command.Separator />
        <Command.Group heading="On this article">
          {#each rows.onArticle as t (t.id)}{@render row(t, true)}{/each}
        </Command.Group>
      {/if}
    {/if}
  </Command.List>
</Command.Root>

<style>
  /* Spacing (approved v3): 6px list padding + 10px row padding puts the
     search icon, the boxes and the + on one 16px inset. Rows are 36px on
     a fine pointer and 44px on touch. */
  :global(.tag-picker) {
    background: transparent;
    padding: 0 !important;
    border-radius: 0 !important;
    font-family: var(--font-ui);
  }
  :global(.tag-list) {
    max-height: 320px;
    overflow-y: auto;
    padding: 6px;
  }
  :global(.tag-picker[data-variant="sheet"] .tag-list) {
    max-height: none;
    padding: var(--space-2) 0;
  }
  :global(.tag-picker [data-command-group-heading]) {
    padding: var(--space-2) 10px var(--space-1);
    font-size: var(--text-xs);
    color: var(--color-text-muted);
  }
  :global(.tag-picker [data-command-separator]) {
    height: 1px;
    margin: 6px -6px;
    background: var(--color-hairline);
  }
  :global(.tag-row) {
    min-height: 36px !important;
    padding: 0 10px !important;
    gap: 10px !important;
    border-radius: 10px !important;
    font-size: var(--text-sm);
  }
  @media (pointer: coarse) {
    :global(.tag-row) {
      min-height: 44px !important;
    }
  }
  :global(.tag-row.create) {
    color: var(--color-text-muted);
  }
  :global(.tag-row.create b) {
    font-weight: var(--weight-medium);
    color: var(--color-text);
  }
  .box {
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border-radius: 5px;
    box-shadow: inset 0 0 0 1.5px var(--color-border-strong);
    flex-shrink: 0;
  }
  .box[data-on="true"] {
    background: var(--color-inverse);
    color: var(--color-text-inverse);
    box-shadow: none;
  }
  .box :global(svg) {
    width: 11px;
    height: 11px;
    stroke-width: 2.4;
  }
  .count {
    margin-left: auto;
    font-size: var(--text-xs);
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }
  .error {
    margin: var(--space-2) 16px 0;
    font-size: var(--text-sm);
    color: color-mix(in srgb, var(--color-danger) 70%, var(--color-text));
  }
  .loading {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3) 10px;
  }
</style>
```

Every token used here exists in `tokens.css` (`--color-inverse` / `--color-text-inverse` are the ink fill and its text, and flip in dark mode). Check that bits-ui renders the `data-command-group-heading` and `data-command-separator` attributes (inspect the DOM in a test run) and adjust those selectors if not.

The `!important` flags here override `command-item`'s Tailwind `min-h-11 px-2 gap-2 rounded-sm`. If you'd rather not use them, pass `class="min-h-9 pointer-coarse:min-h-11 px-2.5 gap-2.5 rounded-[10px]"` on `Command.Item`; `cn()` merges these over the defaults. That is the preferred route because it keeps #25 (overrides into variants) from growing. Then drop the `:global(.tag-row)` sizing rules.

- [x] **Step 4: Run.** `pnpm exec vitest run TagPicker` → PASS. Then `pnpm typecheck && pnpm lint`.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/components/tags/TagPicker.svelte apps/web/src/lib/components/tags/TagPicker.test.ts
git commit -m "feat(web): TagPicker — search, tick list with counts, create

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Reader compositions — `ArticleTags` (desktop popover) and `TagPickerSheet` (phone)

**Files:**

- Create: `apps/web/src/lib/components/reader/ArticleTags.svelte`
- Create: `apps/web/src/lib/components/reader/ArticleTags.test.ts`
- Create: `apps/web/src/lib/components/tags/TagPickerSheet.svelte`
- Create: `apps/web/src/lib/components/tags/TagPickerSheet.test.ts`

**Interfaces:**

- Consumes: `ArticleTagsController` (Task 4), `TagLine` (Task 5), `TagPicker` (Task 7), `BottomSheet` `doneLabel` (Task 6).
- Produces:
  - `ArticleTags` props `{ ctl: ArticleTagsController; isDesktop: boolean; onOpenSheet: () => void }`. On desktop it opens its own popover; on phones it calls `onOpenSheet`.
  - `TagPickerSheet` props `{ ctl: ArticleTagsController; open: boolean; onClose: () => void }`.

- [x] **Step 1: Write the failing tests.** For both files, build a real controller over a mocked IO module, the same as Task 4:

`ArticleTags.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/svelte";

vi.mock("$lib/tags/actions.js", () => ({
  loadArticleTags: vi
    .fn()
    .mockResolvedValue([{ id: "t1", name: "optics", linkId: "l1" }]),
  loadTagOptions: vi.fn().mockResolvedValue([
    { id: "t1", name: "optics", count: 4 },
    { id: "t2", name: "history", count: 9 },
  ]),
  findOrCreateTag: vi.fn(),
  linkTag: vi.fn(),
  unlinkTag: vi.fn(),
}));

import * as io from "$lib/tags/actions.js";
import { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";
import ArticleTags from "./ArticleTags.svelte";

async function ctl() {
  const c = new ArticleTagsController({} as never);
  await c.load("a1");
  return c;
}

describe("ArticleTags", () => {
  beforeEach(() => vi.mocked(io.linkTag).mockReset());

  it("shows the tags as a line with a Tag trigger", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    expect(screen.getByRole("button", { name: "optics" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit tags" })).toHaveTextContent(
      "Tag",
    );
  });

  it("opens the picker in a popover on desktop, loading every tag", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
    expect(io.loadTagOptions).toHaveBeenCalled();
  });

  it("opens the picker from a tag, too", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "optics" }));
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
  });

  it("hands off to the sheet on phones", async () => {
    const onOpenSheet = vi.fn();
    render(ArticleTags, { ctl: await ctl(), isDesktop: false, onOpenSheet });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    expect(onOpenSheet).toHaveBeenCalled();
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("returns focus to the trigger on Escape", async () => {
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    const trigger = screen.getByRole("button", { name: "Edit tags" });
    await fireEvent.click(trigger);
    await screen.findByRole("option", { name: /history/ });
    await fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it("puts a failed tick back and shows why", async () => {
    vi.mocked(io.linkTag).mockRejectedValue(new Error("nope"));
    render(ArticleTags, {
      ctl: await ctl(),
      isDesktop: true,
      onOpenSheet: vi.fn(),
    });
    await fireEvent.click(screen.getByRole("button", { name: "Edit tags" }));
    await fireEvent.click(
      await screen.findByRole("option", { name: /history/ }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't save that tag",
    );
    expect(screen.queryByRole("button", { name: "history" })).toBeNull();
  });
});
```

`TagPickerSheet.test.ts` (same `vi.mock` block and imports, with `TagPickerSheet` from `./TagPickerSheet.svelte`):

```ts
describe("TagPickerSheet", () => {
  it("is titled Tags, loads every tag and closes from Done", async () => {
    const onClose = vi.fn();
    const c = new ArticleTagsController({} as never);
    await c.load("a1");
    render(TagPickerSheet, { ctl: c, open: true, onClose });
    expect(await screen.findByText("Tags")).toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: /history/ }),
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("uses the pill search", async () => {
    const c = new ArticleTagsController({} as never);
    await c.load("a1");
    render(TagPickerSheet, { ctl: c, open: true, onClose: vi.fn() });
    await screen.findByText("Tags");
    expect(
      document.querySelector('[data-slot="command-input-wrapper"]'),
    ).toHaveAttribute("data-variant", "pill");
  });
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run ArticleTags TagPickerSheet` → FAIL.

- [x] **Step 3: Implement** `TagPickerSheet.svelte`:

```svelte
<script lang="ts">
  import BottomSheet from "$lib/components/ui/BottomSheet.svelte";
  import TagPicker from "./TagPicker.svelte";
  import type { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";

  let {
    ctl,
    open,
    onClose,
  }: { ctl: ArticleTagsController; open: boolean; onClose: () => void } =
    $props();

  $effect(() => {
    if (open) void ctl.loadAll();
  });

  function close() {
    ctl.clearError();
    onClose();
  }
</script>

<BottomSheet {open} onClose={close} title="Tags" doneLabel="Done">
  <TagPicker
    variant="sheet"
    onArticle={ctl.onArticleOptions}
    all={ctl.all ?? []}
    loading={ctl.loading}
    error={ctl.error}
    onToggle={(t, on) => ctl.toggle(t, on)}
    onCreate={(name) => ctl.create(name)}
  />
</BottomSheet>
```

`ArticleTags.svelte`:

```svelte
<script lang="ts">
  import * as Popover from "$lib/components/ui/popover";
  import { Button } from "$lib/components/ui/button";
  import { Plus } from "@lucide/svelte";
  import TagLine from "$lib/components/tags/TagLine.svelte";
  import TagPicker from "$lib/components/tags/TagPicker.svelte";
  import type { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";

  let {
    ctl,
    isDesktop,
    onOpenSheet,
  }: {
    ctl: ArticleTagsController;
    isDesktop: boolean;
    onOpenSheet: () => void;
  } = $props();

  let open = $state(false);

  function openPicker() {
    if (!isDesktop) return onOpenSheet();
    open = true;
  }
  function onOpenChange(next: boolean) {
    open = next;
    if (next) void ctl.loadAll();
    else ctl.clearError();
  }
</script>

<TagLine names={ctl.names} onTagClick={openPicker}>
  {#snippet trailing()}
    {#if isDesktop}
      <Popover.Root {open} {onOpenChange}>
        <Popover.Trigger>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="ghost"
              size="sm"
              class="add-tag"
              aria-label="Edit tags"
            >
              <Plus aria-hidden="true" />Tag
            </Button>
          {/snippet}
        </Popover.Trigger>
        <Popover.Content class="tag-popover" align="start" sideOffset={6}>
          <TagPicker
            variant="popover"
            onArticle={ctl.onArticleOptions}
            all={ctl.all ?? []}
            loading={ctl.loading}
            error={ctl.error}
            onToggle={(t, on) => ctl.toggle(t, on)}
            onCreate={(name) => ctl.create(name)}
          />
        </Popover.Content>
      </Popover.Root>
    {:else}
      <Button
        variant="ghost"
        size="sm"
        class="add-tag"
        aria-label="Edit tags"
        onclick={onOpenSheet}
      >
        <Plus aria-hidden="true" />Tag
      </Button>
    {/if}
  {/snippet}
</TagLine>

<style>
  /* The trigger reads as one more word in the line, not a button block. */
  :global(.add-tag) {
    height: auto !important;
    min-height: 44px;
    padding: 0 !important;
    gap: var(--space-1) !important;
    color: var(--color-text-muted) !important;
    font-weight: var(--weight-regular);
  }
  :global(.tag-popover) {
    width: 288px;
    padding: 0 !important;
    border-radius: 16px !important;
    overflow: hidden;
    box-shadow:
      0 0 0 1px var(--color-hairline),
      var(--shadow-xl);
  }
</style>
```

Note: `TagLine` only renders the trailing snippet, so passing it as a child snippet named `trailing` works with Svelte 5 snippet props. Use `Button variant="link"` instead of overriding `ghost` if that already gives a bare text button. Look at the `link` variant in `button.svelte` first: it underlines with the marker, which the mockup doesn't show, so `ghost` plus the class above is the expected route. If the reviewer flags the `!important` overrides against #25, add a `size: "inline"` variant to `button.svelte` (`h-auto p-0 gap-1`, with `hitArea`) in this task, with a test.

Also check whether `Popover.Trigger` in `ui/popover/popover-trigger.svelte` supports the `child` snippet. If it doesn't, give it `class` and the `aria-label` directly and drop the inner `Button`.

- [x] **Step 4: Run.** `pnpm exec vitest run ArticleTags TagPickerSheet` → PASS. Then `pnpm typecheck && pnpm lint`.

- [x] **Step 5: Commit.**

```bash
git add apps/web/src/lib/components/reader/ArticleTags.svelte apps/web/src/lib/components/reader/ArticleTags.test.ts apps/web/src/lib/components/tags/TagPickerSheet.svelte apps/web/src/lib/components/tags/TagPickerSheet.test.ts
git commit -m "feat(web): reader tag line opens the picker (popover / phone sheet)

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Mount in the reader — `ArticleMeta`, `ReaderMoreSheet`, the page

**Files:**

- Modify: `apps/web/src/lib/components/reader/ArticleMeta.svelte` + `ArticleMeta.test.ts`
- Modify: `apps/web/src/lib/components/reader/ReaderMoreSheet.svelte` + `ReaderMoreSheet.test.ts`
- Modify: `apps/web/src/routes/read/[id]/+page.svelte` + `page.test.ts`

**Interfaces:**

- Consumes: `ArticleTags`, `TagPickerSheet`, `ArticleTagsController`, `TagLine`.
- Produces:
  - `ArticleMeta` props: drop `tags`, `onAddTag` and `onRemoveTag`; add `tags?: Snippet`.
  - `ReaderMoreSheet` props: drop `tags`, `onAddTag` and `onRemoveTag`; add `tagNames: string[]` and `onOpenTags: () => void`.

- [x] **Step 1: Update the component tests first.**

In `ArticleMeta.test.ts`, change `props()` to drop `tags`, `onAddTag` and `onRemoveTag`. Replace the test that clicks `remove optics` (around line 49) with:

```ts
it("renders the tags slot under the facts", () => {
  const tags = createRawSnippet(() => ({
    render: () => `<div data-testid="tags-slot">#optics</div>`,
  }));
  render(ArticleMeta, props({ tags }));
  expect(screen.getByTestId("tags-slot")).toBeInTheDocument();
});
```

Add `import { createRawSnippet } from "svelte";`.

In `ReaderMoreSheet.test.ts`, change `props()` to replace `tags`, `onAddTag` and `onRemoveTag` with `tagNames: ["optics"], onOpenTags: vi.fn()`. Replace the "leads with the tags" assertions and the `remove optics` test (around line 60) with:

```ts
it("leads with a Tags row showing the article's tags", async () => {
  render(ReaderMoreSheet, props());
  const row = await screen.findByTestId("tags-row");
  expect(row).toHaveTextContent("Tags");
  expect(row.textContent?.replace(/\s+/g, "")).toContain("#optics");
});

it("opens the tag picker from the Tags row", async () => {
  const onOpenTags = vi.fn();
  render(ReaderMoreSheet, props({ onOpenTags }));
  await fireEvent.click(await screen.findByTestId("tags-row"));
  expect(onOpenTags).toHaveBeenCalled();
});

it("invites adding tags when there are none", async () => {
  render(ReaderMoreSheet, props({ tagNames: [] }));
  expect(await screen.findByTestId("tags-row")).toHaveTextContent("Add tags");
});
```

The "keeps the menu's order" test still lists only the `more-row` rows; the tags row uses its own test id, so that test is unchanged.

In `page.test.ts`, add to the mobile describe that has "opens the article's actions from More" (around line 1151):

```ts
it("opens the tag picker sheet from More's Tags row", async () => {
  render(ReaderPage);
  await fireEvent.click(await screen.findByText("More"));
  await fireEvent.click(await screen.findByTestId("tags-row"));
  const sheet = await screen.findByRole("dialog");
  expect(within(sheet).getByText("Tags")).toBeInTheDocument();
  expect(
    within(sheet).getByRole("button", { name: "Done" }),
  ).toBeInTheDocument();
});
```

- [x] **Step 2: Run, confirm failure.** `pnpm exec vitest run ArticleMeta ReaderMoreSheet "read/\[id\]/page"` → the new tests FAIL.

- [x] **Step 3: Implement `ArticleMeta`.** Remove the `TagEditor` import and the three tag props. Add `import type { Snippet } from "svelte";` and the prop `tags?: Snippet`. Replace the `.tags` block with:

```svelte
{#if tags}
  <div class="tags">{@render tags()}</div>
{/if}
```

- [x] **Step 4: Implement `ReaderMoreSheet`.** Remove the `TagEditor` import and the tag props; add `tagNames: string[]` and `onOpenTags: () => void`. Import `TagLine` and `Tag` from `@lucide/svelte`. Replace the `<h3 class="section">Tags</h3>` and `TagEditor` lines with:

```svelte
<ul class="rows">
  <li>
    <button data-testid="tags-row" onclick={onOpenTags}>
      <Tag class="icon-md" aria-hidden="true" />
      <span class="tags-label">Tags</span>
      {#if tagNames.length}
        <span class="tags-value"><TagLine names={tagNames} max={2} /></span>
      {:else}
        <span class="tags-value empty-hint">Add tags</span>
      {/if}
    </button>
  </li>
</ul>
```

Add to the `<style>`:

```css
.tags-value {
  margin-left: auto;
  min-width: 0;
}
.empty-hint {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
```

The next `<h3 class="section">Add to collection</h3>` is no longer `:first-child`, so it keeps its top margin as intended.

- [x] **Step 5: Implement the page.** In `+page.svelte`:

  1. Remove `manualTags`, `loadTags`, `addTag` and `removeTag`, plus any imports left unused (`slugify` from the `@readmepls/core` import list, `ClientResponseError`, `RecordModel`). Check each with `grep` before removing; other code in the page may still use them.
  2. Add:

```ts
import ArticleTags from "$lib/components/reader/ArticleTags.svelte";
import TagPickerSheet from "$lib/components/tags/TagPickerSheet.svelte";
import { ArticleTagsController } from "$lib/tags/tags-controller.svelte.js";
// …after `pb` is created:
const tagsCtl = new ArticleTagsController(pb);
let tagsSheetOpen = $state(false);
```

3. In `onMount`, replace `await loadTags(id);` with `await tagsCtl.load(id);`.
4. Pass the tags slot to `ArticleMeta` (drop the old three props):

```svelte
        <ArticleMeta
          {source}
          {originalUrl}
          readTime={(content.read_time as number | undefined) ?? null}
          created={(article?.created as string | undefined) ?? ""}
        >
          {#snippet tags()}
            <ArticleTags
              ctl={tagsCtl}
              {isDesktop}
              onOpenSheet={() => (tagsSheetOpen = true)}
            />
          {/snippet}
        </ArticleMeta>
```

5. Update `ReaderMoreSheet` (drop the old three props):

```svelte
tagNames={tagsCtl.names}
onOpenTags={() => {
  activeSheet = null;
  tagsSheetOpen = true;
}}
```

6. Mount the phone sheet next to the other sheets, inside the same `{#if content && !isDesktop && !failed}` block:

```svelte
<TagPickerSheet
  ctl={tagsCtl}
  open={tagsSheetOpen}
  onClose={() => (tagsSheetOpen = false)}
/>
```

- [x] **Step 6: Run.** `pnpm exec vitest run ArticleMeta ReaderMoreSheet "read/\[id\]/page" tags` → PASS. Then `pnpm typecheck && pnpm lint`.

- [x] **Step 7: Commit.**

```bash
git add apps/web/src/lib/components/reader "apps/web/src/routes/read/[id]"
git commit -m "feat(web): reader shows tags as a #tag line with the picker

The article meta gets the line and a Tag trigger; on phones More's Tags
row opens the same picker sheet. Tag reads and writes move out of the
page into the tags controller.

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Library card, dev sheet, retire `TagEditor` and the `tag` badge

**Files:**

- Modify: `apps/web/src/lib/components/ArticleCard.svelte` + `ArticleCard.test.ts`
- Modify: `apps/web/src/routes/dev/components/sections/Controls.svelte`
- Modify: `apps/web/src/lib/components/ui/badge/badge.svelte` + `badge.test.ts`
- Delete: `apps/web/src/lib/components/TagEditor.svelte`, `apps/web/src/lib/components/TagEditor.test.ts`
- Create: `apps/web/src/lib/components/tags/retired.test.ts`

**Interfaces:**

- Consumes: `TagLine` (Task 5).

- [ ] **Step 1: Write the failing tests.** In `ArticleCard.test.ts`, extend "shows AI tags for a pro-tier viewer":

```ts
it("shows AI tags for a pro-tier viewer as a #tag line", () => {
  page.set({ ...basePageValue, data: { tier: "pro" } });
  const { container } = render(ArticleCard, { article: ready() });
  expect(screen.getByText("ai")).toBeInTheDocument();
  expect(container.querySelector('[data-slot="tag-line"]')).not.toBeNull();
  expect(container.querySelector('[data-slot="badge"]')).toBeNull();
});

it("caps the card's tags at three, then +N", () => {
  page.set({ ...basePageValue, data: { tier: "pro" } });
  render(ArticleCard, {
    article: article({
      extract_status: "ok",
      title: "Hello",
      ai_tags_json: ["a", "b", "c", "d", "e"],
    }),
  });
  expect(screen.getByText("+2")).toBeInTheDocument();
});
```

If `container.querySelector('[data-slot="badge"]')` picks up a badge the card uses for something else (a status badge, say), narrow the query to the `.tags` wrapper.

Create `retired.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { readFileSync, globSync } from "node:fs";
import { resolve } from "node:path";

const srcRoot = resolve(import.meta.dirname, "../../..");

describe("retired tag UI", () => {
  it("nothing imports TagEditor", () => {
    const files = globSync("**/*.{svelte,ts}", { cwd: srcRoot });
    const self = "lib/components/tags/retired.test.ts";
    const offenders = files.filter(
      (f) =>
        f !== self &&
        /TagEditor/.test(readFileSync(resolve(srcRoot, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it('no Badge uses the retired "tag" variant', () => {
    const files = globSync("**/*.svelte", { cwd: srcRoot });
    const offenders = files.filter((f) =>
      /variant="tag"/.test(readFileSync(resolve(srcRoot, f), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
```

- [ ] **Step 2: Run, confirm failure.** `pnpm exec vitest run ArticleCard tags/retired` → FAIL. The card still uses badges, `TagEditor` still exists, and `Controls.svelte` and the card use `variant="tag"`.

- [ ] **Step 3: Implement.**
  - `ArticleCard.svelte`: import `TagLine`, and replace the `{#each … Badge variant="tag"}` loop inside `<div class="tags">` with `<TagLine names={tags.filter((t) => t.trim())} max={3} />`. Remove the `Badge` import if nothing else in the file uses it. Keep the `.tags` wrapper and its `pointer-events: none`.
  - `Controls.svelte`: import `TagLine`, and replace `<Badge variant="tag">tag</Badge>` with `<TagLine names={["optics", "turbulence"]} />`.
  - `badge.svelte`: delete the `tag:` line from `variants.variant`.
  - `badge.test.ts`: delete the test `"tag is quiet: secondary tone, xs text"`.
  - `git rm apps/web/src/lib/components/TagEditor.svelte apps/web/src/lib/components/TagEditor.test.ts`.

- [ ] **Step 4: Run the whole suite.** `pnpm test` → everything passes. Then `pnpm typecheck && pnpm lint`. Typecheck catches any leftover `variant: "tag"` in TypeScript.

- [ ] **Step 5: Commit.**

```bash
git add -A apps/web/src
git commit -m "feat(web): library cards share the #tag line; retire TagEditor

Cards show their (Pro, AI) tags through TagLine, capped at three. The
old editor and the tag badge variant go.

Refs #29

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Real-browser check and owner review (controller-run)

- [x] **Step 1: Run the stack.** Start PocketBase and the web dev server (see `CLAUDE.md` › Commands). Seed one user with about 8 manual tags spread across articles, one article with 2 manual tags, one with none, one Pro-tier library card with 5 AI tags, and one failed article.
- [x] **Step 2: Capture**, at 360, 390 and 1280, in light and dark:
  - the reader meta's tag line (with tags and without);
  - the picker popover: just opened, typing a new name (Create showing), typing an exact name, the error state (block the request in devtools);
  - the phone: More → Tags row → picker sheet;
  - a library card with `+N`;
  - the failed article with Retry · Open original · Delete, and its confirm dialog.

  Check there is no horizontal overflow at 360. Check that the picker's icon, boxes and `+` share one inset (compare with `docs/superpowers/mockups/2026-12-03-tags/tags-picker.html`). Check keyboard use: Tab to "Tag", Enter, type, arrow keys, Enter, Escape → focus back on "Tag".

- [ ] **Step 3: Owner review.** Show the captures and note each deviation from the mockups. Changes become fix commits against the owning task. On approval, close #29: put `Closes #29` in the final fix commit or in the squash message.
