import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, GitBranch, Layers, Workflow } from 'lucide-react';

export type PortfolioTemplateValue = 'SAFE_FULL' | 'SAFE_BASIC' | 'WATERFALL';

type Option = {
  value: PortfolioTemplateValue;
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number }>;
};

const OPTIONS: Option[] = [
  {
    value: 'SAFE_BASIC',
    label: 'Basic SAFe',
    description: 'Initiative → Epic (default)',
    icon: Layers,
  },
  {
    value: 'SAFE_FULL',
    label: 'Full SAFe',
    description: 'Theme → Initiative → Epic',
    icon: Workflow,
  },
  {
    value: 'WATERFALL',
    label: 'Waterfall',
    description: 'Project → Phase',
    icon: GitBranch,
  },
];

export default function PortfolioTemplateSelector({
  value,
  onChange,
  disabled = false,
}: {
  value: PortfolioTemplateValue;
  onChange: (next: PortfolioTemplateValue) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => OPTIONS.find((o) => o.value === value) || OPTIONS[0],
    [value],
  );
  const SelectedIcon = selected.icon;

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!wrapRef.current) return;
      if (!wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 12px',
          border: '1px solid #EAECF0',
          borderRadius: 8,
          background: disabled ? '#F9FAFB' : '#FFFFFF',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: '#111827',
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, textAlign: 'left' }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              border: '1px solid #EAECF0',
              background: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: '0 0 auto',
              color: '#344054',
            }}
          >
            <SelectedIcon size={16} />
          </span>
          <span style={{ minWidth: 0 }}>
            <span
              style={{
                display: 'block',
                fontSize: 14,
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {selected.label}
            </span>
            <span style={{ display: 'block', fontSize: 12, color: '#667085', marginTop: 2 }}>
              {selected.description}
            </span>
          </span>
        </span>
        <ChevronDown size={16} style={{ color: '#667085', flex: '0 0 auto' }} />
      </button>

      {open ? (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            background: '#FFFFFF',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 12px 30px rgba(16,24,40,0.12)',
            overflow: 'hidden',
            zIndex: 50,
          }}
        >
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  border: 'none',
                  background: isSelected ? '#F9FAFB' : '#FFFFFF',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      border: '1px solid #EAECF0',
                      background: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#344054',
                      flex: '0 0 auto',
                      marginTop: 2,
                    }}
                  >
                    <Icon size={16} />
                  </span>
                  <span>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 500, color: '#111827' }}>
                      {opt.label}
                    </span>
                    <span style={{ display: 'block', fontSize: 12, color: '#667085', marginTop: 2 }}>
                      {opt.description}
                    </span>
                  </span>
                </span>
                {isSelected ? <Check size={16} style={{ color: '#111827', flex: '0 0 auto' }} /> : <span style={{ width: 16 }} />}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
