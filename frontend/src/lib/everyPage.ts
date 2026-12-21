// A whole paged list, for lookups — never for a list a person reads.
//
// Cradle's lists come a page at a time (CRADLE-DECISIONS.md #78, rule F12), and a
// screen that shows a list pages it with `usePagedList` and "Load more". A few
// places need the whole list to look something up instead: the capability words
// a page shows beside a key, a picker of capabilities, finding one of your agents
// by id. Offering "Load more" there would be wrong, and stopping at the first page
// would silently miss what comes after it. This follows the cursor to the end,
// at the largest page Cradle allows, so it costs one request for every list the
// pilot has today.

import { useEffect, useMemo } from "react";
import { usePagedList, type ListParams } from "./paging";

/** Cradle's largest page (`agent/paging.py` MAX_LIMIT). */
const LARGEST_PAGE = 200;

export interface WholeList<T> {
  /** Every item once the last page has arrived; undefined until then, or while disabled. */
  data: T[] | undefined;
  /** True until the last page has arrived. */
  isPending: boolean;
  error: Error | null;
}

/** Every item of a list endpoint, page after page, for a lookup or a picker. */
export function useEveryPage<T>(
  key: readonly unknown[],
  path: string,
  params: ListParams = {},
  options: { enabled?: boolean } = {},
): WholeList<T> {
  const list = usePagedList<T>(key, path, { ...params, limit: LARGEST_PAGE }, options);
  const { hasMore, query } = list;
  useEffect(() => {
    if (hasMore && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [hasMore, query]);
  const complete = query.isSuccess && !hasMore;
  // One array per arrival of data, not per render, so callers can memoize on it.
  const data = useMemo(() => (complete ? query.data?.pages.flatMap((p) => p.items) : undefined),
                       [complete, query.data]);
  return {
    data,
    isPending: !complete && !query.error,
    error: query.error,
  };
}
