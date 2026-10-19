import { useCallback, useMemo, useState } from 'react';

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

  return {
    selectedIds,
    selectedVisibleIds,
    toggle,
    clear,
    setSelectedIds,
    isSelected: (id: string) => selectedIds.includes(id),
  };
}
