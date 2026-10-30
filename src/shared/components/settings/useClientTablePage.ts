import { useEffect, useMemo, useState } from 'react';

const DEFAULT_PAGE_SIZE = 25;
export const SETTINGS_PAGE_SIZE_OPTIONS = [25, 50, 100, 200] as const;

/** Client-side pagination for settings list tables (NG-737 / NGB-078). Default page size 25. */
export function useClientTablePage<T>(items: T[], defaultPageSize: number = DEFAULT_PAGE_SIZE) {
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [pageIndex, setPageIndex] = useState(0);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);

  useEffect(() => {
    setPageIndex(0);
  }, [items, pageSize]);

  const safeIndex = Math.min(pageIndex, totalPages - 1);

  const pageItems = useMemo(() => {
    const start = safeIndex * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, pageSize, safeIndex]);

  const rangeStart = total === 0 ? 0 : safeIndex * pageSize + 1;
  const rangeEnd = Math.min(safeIndex * pageSize + pageSize, total);

  return {
    pageItems,
    pageSize,
    setPageSize: (n: number) => {
      setPageSize(n);
      setPageIndex(0);
    },
    pageIndex: safeIndex,
    setPageIndex,
    total,
    totalPages,
    rangeStart,
    rangeEnd,
    canPrev: safeIndex > 0,
    canNext: safeIndex < totalPages - 1 && total > 0,
    goPrev: () => setPageIndex((i) => Math.max(0, i - 1)),
    goNext: () => setPageIndex((i) => Math.min(totalPages - 1, i + 1)),
  };
}
