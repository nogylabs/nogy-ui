import { useEffect, useMemo, useRef, useState } from 'react';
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
  disabledHint?: string;
  disabled?: boolean;
  onChange: (nextStatusId: string) => void;
};

export default function StatusSelector({
  currentStatusId,
  allStatuses,
  validNextStatuses,
  disabledHint = 'Not accessible from here',
  disabled,
  onChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const validIds = useMemo(() => new Set(validNextStatuses.map((s) => s.id)), [validNextStatuses]);

  const current = useMemo(
    () => allStatuses.find((s) => s.id === currentStatusId) || allStatuses[0] || null,
    [allStatuses, currentStatusId],
  );

  const options = useMemo(() => {
    const rest = allStatuses.filter((s) => s.id !== currentStatusId);
    const accessible = rest.filter((s) => validIds.has(s.id));
    const inaccessible = rest.filter((s) => !validIds.has(s.id));
    return { accessible, inaccessible };
  }, [allStatuses, currentStatusId, validIds]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) setOpen(false);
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
          background: '#fff',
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
            <span style={{ fontSize: 13, color: '#344054' }}>Select status</span>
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
            background: '#fff',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
            overflow: 'hidden',
            zIndex: 50,
          }}
        >
          {options.accessible.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setOpen(false);
                onChange(s.id);
              }}
              style={{
                width: '100%',
                border: 'none',
                background: '#fff',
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
        </div>
      )}
    </div>
  );
}

