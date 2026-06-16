import { useEffect } from 'react';

/** Closes overlays/modals on Escape — same behaviour as clicking Cancel. */
export function useCancelOnEscape(open: boolean, onCancel: () => void): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);
}
