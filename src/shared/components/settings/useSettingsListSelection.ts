import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/** Row selection for settings list tables (NG-737). */
export function useSettingsListSelection<T extends { id: string }>(
  items: T[],
  isSelectable: (item: T) => boolean = () => true,
) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionsOpen, setActionsOpen] = useState(false);
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);

  const selectableItems = useMemo(() => items.filter(isSelectable), [items, isSelectable]);

  const allSelectableSelected =
    selectableItems.length > 0 && selectableItems.every((item) => selectedIds.has(item.id));
  const someSelectableSelected = selectableItems.some((item) => selectedIds.has(item.id));

  useEffect(() => {
    const el = headerCheckboxRef.current;
    if (el) el.indeterminate = someSelectableSelected && !allSelectableSelected;
  }, [someSelectableSelected, allSelectableSelected]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(
    (checked: boolean) => {
      if (!checked) {
        setSelectedIds(new Set());
        return;
      }
      setSelectedIds(new Set(selectableItems.map((item) => item.id)));
    },
    [selectableItems],
  );

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
    setActionsOpen(false);
  }, []);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.has(item.id)),
    [items, selectedIds],
  );

  return {
    selectedIds,
    setSelectedIds,
    actionsOpen,
    setActionsOpen,
    headerCheckboxRef,
    allSelectableSelected,
    someSelectableSelected,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    selectedItems,
    selectionCount: selectedIds.size,
    isSelectable,
  };
}
