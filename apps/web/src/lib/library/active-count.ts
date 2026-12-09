import type { LibraryParams } from "@readmepls/types";

// One per active filter value, matching the chips ActiveFilters shows. The
// search query has its own chip and isn't counted.
export function activeFilterCount(params: LibraryParams): number {
  return (
    params.read.length +
    params.time.length +
    params.tag.length +
    params.collection.length +
    params.source.length +
    params.lang.length +
    params.author.length +
    params.has.length +
    params.attention.length +
    (params.saved ? 1 : 0) +
    (params.published ? 1 : 0) +
    (params.favsrc ? 1 : 0)
  );
}
