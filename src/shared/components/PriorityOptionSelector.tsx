import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import PriorityOptionLabel, { type PriorityOptionLabelProps } from './PriorityOptionLabel';

export type PriorityOption = {
  id: string;
  label: string;
  color?: string | null;
};

type Props = {
  value: string | null | undefined;
  options: PriorityOption[];
  disabled?: boolean;
  placeholder?: string;
  /** When true, list includes a Clear row that calls onChange(null). */
  allowClear?: boolean;
  onChange: (optionId: string | null) => void;
};

export default function PriorityOptionSelector({
  value,
  options,
  disabled = false,
  placeholder = 'Select priority',
  allowClear = false,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const current = useMemo(
    () => options.find((option) => option.id === value) || null,
    [options, value],
  );

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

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

      {open && !disabled && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
            overflow: 'hidden',
            zIndex: 50,
            maxHeight: 280,
            overflowY: 'auto',
          }}
        >
          {allowClear ? (
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                setOpen(false);
                onChange(null);
              }}
              style={{
                width: '100%',
                border: 'none',
                background: !value ? '#F9FAFB' : '#fff',
                padding: '10px 12px',
                textAlign: 'left',
                fontSize: 13,
                color: '#667085',
                cursor: 'pointer',
              }}
            >
              Clear priority
            </button>
          ) : null}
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
            <div style={{ padding: '12px', fontSize: 13, color: '#667085' }}>No priority options</div>
          )}
        </div>
      )}
    </div>
  );
}
