import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import PriorityOptionLabel from './PriorityOptionLabel';

export type ColoredOption = {
  id: string;
  label: string;
  color?: string | null;
};

type Props = {
  value: string | null | undefined;
  options: ColoredOption[];
  disabled?: boolean;
  placeholder?: string;
  onChange: (optionId: string) => void;
};

type MenuPos = { top: number; left: number; width: number; maxHeight: number };

export default function ColoredOptionSelector({
  value,
  options,
  disabled = false,
  placeholder = 'Select option',
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const current = useMemo(
    () => options.find((option) => option.id === value) || null,
    [options, value],
  );

  const updateMenuPos = () => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 4;
    const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
    const spaceAbove = rect.top - gap - 8;
    const preferBelow = spaceBelow >= 180 || spaceBelow >= spaceAbove;
    const maxHeight = Math.max(140, Math.min(280, preferBelow ? spaceBelow : spaceAbove));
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
    const onDocMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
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
              background: 'var(--ng-surface-panel, #fff)',
              border: '1px solid #EAECF0',
              borderRadius: 10,
              boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
              overflow: 'hidden',
              zIndex: 10050,
              maxHeight: menuPos.maxHeight,
              overflowY: 'auto',
            }}
          >
            {options.map((option) => {
              const selected = option.id === value;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOpen(false);
                    onChange(option.id);
                  }}
                  style={{
                    width: '100%',
                    border: 'none',
                    background: selected ? '#F9FAFB' : '#fff',
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                  }}
                >
                  <PriorityOptionLabel label={option.label} color={option.color} />
                  {selected ? <span style={{ fontSize: 12, color: '#667085' }}>selected</span> : null}
                </button>
              );
            })}
            {options.length === 0 && (
              <div style={{ padding: '12px', fontSize: 13, color: '#667085' }}>No options</div>
            )}
          </div>,
          document.body,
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
            <PriorityOptionLabel label={current.label} color={current.color} />
          ) : (
            <span style={{ fontSize: 13, color: '#98A2B3' }}>{placeholder}</span>
          )}
        </div>
        <ChevronDown size={16} color="#667085" />
      </button>
      {menu}
    </div>
  );
}
