import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import StatusLabel from './StatusLabel';

type StatusOption = {
  id: string;
  name: string;
  category?: string;
  color?: string;
};

type Props = {
  currentStatusId: string;
  allStatuses: StatusOption[];
  validNextStatuses: StatusOption[];
  /** Count of direct (explicit edge) targets at the start of `validNextStatuses`; enables UI separator before global-only rows. */
  explicitTransitionCount?: number;
  disabledHint?: string;
  disabled?: boolean;
  onChange: (nextStatusId: string) => void;
};

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

export default function StatusSelector({
  currentStatusId,
  allStatuses,
  validNextStatuses,
  explicitTransitionCount,
  disabledHint = 'Not accessible from here',
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const validIds = useMemo(() => new Set(validNextStatuses.map((s) => s.id)), [validNextStatuses]);

  const current = useMemo(() => {
    if (!currentStatusId) return null;
    return allStatuses.find((s) => s.id === currentStatusId) || null;
  }, [allStatuses, currentStatusId]);

  const options = useMemo(() => {
    const rest = allStatuses.filter((s) => s.id !== currentStatusId);
    const restById = new Map(rest.map((s) => [s.id, s]));
    // Preserve API order: explicit transitions (α) then global-only (α) — see GET …/valid-transitions (NG-098 Ph 2.2).
    const accessible: StatusOption[] = [];
    const seen = new Set<string>();
    for (const v of validNextStatuses) {
      if (v.id === currentStatusId || seen.has(v.id)) continue;
      if (!validIds.has(v.id)) continue;
      accessible.push(restById.get(v.id) ?? v);
      seen.add(v.id);
    }
    for (const s of rest) {
      if (validIds.has(s.id) && !seen.has(s.id)) accessible.push(s);
    }
    const inaccessible = rest.filter((s) => !validIds.has(s.id));
    return { accessible, inaccessible };
  }, [allStatuses, currentStatusId, validIds, validNextStatuses]);

  const showExplicitGlobalSeparator = useMemo(() => {
    const n = explicitTransitionCount;
    if (n == null || n <= 0) return false;
    return n < options.accessible.length;
  }, [explicitTransitionCount, options.accessible.length]);

  const separatorStyle: CSSProperties = {
    height: 1,
    background: '#E8ECF0',
    margin: '4px 12px',
    flexShrink: 0,
  };

  const updateMenuPos = () => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const preferBelow = spaceBelow >= 160 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(120, Math.min(280, preferBelow ? spaceBelow : spaceAbove));
    const top = preferBelow ? rect.bottom + gap : Math.max(8, rect.top - gap - maxHeight);
    setMenuPos({
      top,
      left: rect.left,
      width: Math.max(rect.width, 180),
      maxHeight,
    });
  };

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    updateMenuPos();
    const onReposition = () => updateMenuPos();
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  const menu =
    open && !disabled && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              overflowY: 'auto',
              background: 'var(--ng-surface-panel, #fff)',
              border: '1px solid #EAECF0',
              borderRadius: 10,
              boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
              zIndex: 10050,
            }}
          >
            {options.accessible.map((s, index) => (
              <Fragment key={s.id}>
                {showExplicitGlobalSeparator && index === explicitTransitionCount ? (
                  <div style={separatorStyle} role="separator" aria-hidden />
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onChange(s.id);
                  }}
                  style={{
                    width: '100%',
                    border: 'none',
                    background: 'var(--ng-surface-panel, #fff)',
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                  }}
                >
                  <StatusLabel statusName={s.name} statusCategory={s.category} color={s.color} />
                  <span style={{ fontSize: 12, color: '#667085' }}>available</span>
                </button>
              </Fragment>
            ))}

            {options.inaccessible.length > 0 && (
              <div style={{ borderTop: '1px solid #EAECF0' }}>
                {options.inaccessible.map((s) => (
                  <div
                    key={s.id}
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      opacity: 0.55,
                    }}
                  >
                    <StatusLabel statusName={s.name} statusCategory={s.category} color={s.color} />
                    <span style={{ fontSize: 12, color: '#667085' }}>{disabledHint}</span>
                  </div>
                ))}
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          minWidth: 180,
          minHeight: 38,
          padding: '8px 10px',
          border: '1px solid #EAECF0',
          borderRadius: 8,
          background: 'var(--ng-surface-panel, #fff)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {current ? (
            <StatusLabel
              statusName={current.name}
              statusCategory={current.category}
              color={current.color}
            />
          ) : (
            <span style={{ fontSize: 13, color: '#98A2B3' }}>Select status</span>
          )}
        </div>
        <ChevronDown size={16} color="#667085" />
      </button>
      {menu}
    </div>
  );
}
