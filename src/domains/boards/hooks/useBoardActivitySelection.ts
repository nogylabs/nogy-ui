import { useCallback, useMemo, useState } from 'react';

export type ColumnSelectState = 'none' | 'some' | 'all';

export function columnSelectState(
  columnIds: string[],
  selectedIds: string[],
): ColumnSelectState {
  if (columnIds.length === 0) return 'none';
  const selectedSet = new Set(selectedIds);
  let selectedCount = 0;
  for (const id of columnIds) {
    if (selectedSet.has(id)) selectedCount += 1;
  }
  if (selectedCount === 0) return 'none';
  if (selectedCount === columnIds.length) return 'all';
  return 'some';
}

export function useBoardActivitySelection(visibleActivityIds: string[]) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const visibleSet = useMemo(() => new Set(visibleActivityIds), [visibleActivityIds]);

  const selectedVisibleIds = useMemo(
    () => selectedIds.filter((id) => visibleSet.has(id)),
    [selectedIds, visibleSet],
  );

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const clear = useCallback(() => setSelectedIds([]), []);

  /** Select or deselect a column’s loaded/visible IDs only (Q372.1=A). Other columns unchanged. */
  const toggleColumn = useCallback((columnIds: string[]) => {
    if (columnIds.length === 0) return;
    setSelectedIds((prev) => {
      const prevSet = new Set(prev);
      const allSelected = columnIds.every((id) => prevSet.has(id));
      if (allSelected) {
        const drop = new Set(columnIds);
        return prev.filter((id) => !drop.has(id));
      }
      const next = new Set(prev);
      for (const id of columnIds) next.add(id);
      return Array.from(next);
    });
  }, []);

  const getColumnSelectState = useCallback(
    (columnIds: string[]): ColumnSelectState => columnSelectState(columnIds, selectedIds),
    [selectedIds],
  );

  return {
    selectedIds,
    selectedVisibleIds,
    toggle,
    clear,
    setSelectedIds,
    toggleColumn,
    getColumnSelectState,
    isSelected: (id: string) => selectedIds.includes(id),
  };
}
