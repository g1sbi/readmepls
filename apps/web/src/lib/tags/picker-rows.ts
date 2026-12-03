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

  const slug = slugify(q);
  // A same-slug tag ("fluids 101" for "fluids-101") is listed even with no
  // name match, so Enter never ticks a row the picker is not showing.
  const matches = (t: TagOption) =>
    t.name.toLowerCase().includes(ql) ||
    (slug !== "" && slugify(t.name) === slug);
  const starts = (t: TagOption) => t.name.toLowerCase().startsWith(ql);
  const rank = (a: TagOption, b: TagOption) =>
    Number(starts(b)) - Number(starts(a)) || byCountThenName(a, b);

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
