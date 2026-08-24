"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PageMeta, PaginatedResponse } from "@/types/pagination";

const DEFAULT_LIMIT = 10;

interface UsePaginatedQueryOptions<T> {
  /** Gọi API lấy 1 trang dữ liệu; page truyền vào tuỳ theo ngữ cảnh gọi. */
  queryFn: (params: {
    page: number;
    limit: number;
  }) => Promise<PaginatedResponse<T>>;
  /**
   * Các giá trị filter/search bên ngoài (đã debounce nếu cần) — thay đổi thì
   * hook tự quay về trang 1 và fetch lại. Truyền mảng literal ở nơi gọi.
   */
  deps?: readonly unknown[];
  /** Số dòng/trang cố định, không cho người dùng đổi. Mặc định 10. */
  limit?: number;
}

// Cơ chế fetch + phân trang dùng chung cho mọi trang danh sách quản lý của
// admin: mỗi trang chỉ cần cung cấp queryFn + deps (search/filter riêng),
// còn state page/items/meta/loading/error được hook lo hết.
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
    // queueMicrotask để không setState đồng bộ ngay trong thân effect (cùng
    // cách làm ở trang users trước đây) — tránh lint set-state-in-effect.
    queueMicrotask(() => {
      const filtersChanged = prevDepsKeyRef.current !== depsKey;
      prevDepsKeyRef.current = depsKey;

      // Filter/search vừa đổi và đang không ở trang 1: quay về trang 1 trước,
      // effect sẽ tự chạy lại (vì page đổi) rồi mới thật sự fetch — tránh
      // fetch nhầm "trang cũ" của bộ lọc mới.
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
