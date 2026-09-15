"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PageMeta, PaginatedResponse } from "@/types/pagination";

const DEFAULT_LIMIT = 10;

interface UsePaginatedQueryOptions<T> {
  /** Calls the API to fetch one page of data; page is passed in depending on the calling context. */
  queryFn: (params: {
    page: number;
    limit: number;
  }) => Promise<PaginatedResponse<T>>;
  /**
   * External filter/search values (already debounced if needed) — when
   * they change, the hook resets to page 1 and refetches on its own. Pass
   * a literal array at the call site.
   */
  deps?: readonly unknown[];
  /** A fixed rows/page count the user can't change. Defaults to 10. */
  limit?: number;
}

// A shared fetch + pagination mechanism for every admin management list
// page: each page only needs to provide queryFn + deps (its own
// search/filter), the hook handles the page/items/meta/loading/error
// state entirely.
export function usePaginatedQuery<T>({
  queryFn,
  deps = [],
  limit = DEFAULT_LIMIT,
}: UsePaginatedQueryOptions<T>) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const depsKey = JSON.stringify(deps);
  const prevDepsKeyRef = useRef(depsKey);

  const runQuery = useCallback(
    (targetPage: number) => {
      setIsLoading(true);
      return queryFn({ page: targetPage, limit })
        .then((result) => {
          setItems(result.items);
          setMeta(result.meta);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(err);
        })
        .finally(() => {
          setIsLoading(false);
        });
    },
    [limit, queryFn],
  );

  useEffect(() => {
    // queueMicrotask so setState doesn't run synchronously right inside
    // the effect body (same approach used on the users page before) —
    // avoids the set-state-in-effect lint rule.
    queueMicrotask(() => {
      const filtersChanged = prevDepsKeyRef.current !== depsKey;
      prevDepsKeyRef.current = depsKey;

      // A filter/search just changed and we're not on page 1: reset to
      // page 1 first, the effect will re-run itself (since page changed)
      // and only then actually fetch — avoids wrongly fetching the "old
      // page" for the new filter.
      if (filtersChanged && page !== 1) {
        setPage(1);
        return;
      }

      void runQuery(page);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, depsKey]);

  const refetch = useCallback(() => runQuery(page), [runQuery, page]);

  return {
    items,
    meta,
    page,
    limit,
    setPage,
    isLoading,
    error,
    refetch,
  };
}
