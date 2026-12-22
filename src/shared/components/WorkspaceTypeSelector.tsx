import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  FolderClock,
  type LucideIcon,
} from 'lucide-react';
import { workspaceTypeIcon } from '../lib/workspaceTypeIcon';

export type WorkspaceTypeSelectorValue =
  | 'PORTFOLIO'
  | 'DEVELOPMENT'
  | 'CUSTOM'
  | 'OPS'
  | 'SERVICE_DESK'
  | 'DOCUMENTATION'
  | 'BIZ_DEV'
  | 'MARKETING';

export type WorkspaceTypeOption = {
  value: WorkspaceTypeSelectorValue;
  label: string;
  description?: string;
  icon: LucideIcon;
};

export const WORKSPACE_TYPE_OPTIONS: WorkspaceTypeOption[] = [
  { value: 'PORTFOLIO', label: 'Portfolio', description: 'Strategic portfolio planning hierarchy.', icon: workspaceTypeIcon('PORTFOLIO') },
  { value: 'DEVELOPMENT', label: 'Development', description: 'Software delivery (Feature → Story/Task/Bug).', icon: workspaceTypeIcon('DEVELOPMENT') },
  {
    value: 'OPS',
    label: 'Operations',
    description:
      'Day-to-day operations — requests, incidents, problems, and tasks. Entry-level ops template; richer ops templates may follow later.',
    icon: workspaceTypeIcon('OPS'),
  },
  {
    value: 'BIZ_DEV',
    label: 'Business Development',
    description:
      'Partners, opportunities, and follow-up. Entry-level BD template; richer CRM-style templates may follow later.',
    icon: workspaceTypeIcon('BIZ_DEV'),
  },
  {
    value: 'MARKETING',
    label: 'Marketing & Community',
    description:
      'Campaigns, content, events, and community work. Entry-level marketing template; richer templates may follow later.',
    icon: workspaceTypeIcon('MARKETING'),
  },
  { value: 'SERVICE_DESK', label: 'Service Management', description: 'Manage service requests, customers and SLAs.', icon: workspaceTypeIcon('SERVICE_DESK') },
  { value: 'DOCUMENTATION', label: 'Documentation', description: 'Write articles and publish a documentation portal.', icon: workspaceTypeIcon('DOCUMENTATION') },
  { value: 'CUSTOM', label: 'Custom', description: 'Blank workspace — configure schemes yourself.', icon: workspaceTypeIcon('CUSTOM') },
];

export default function WorkspaceTypeSelector({
  value,
  onChange,
  disabled = false,
  allowedTypes,
}: {
  value: WorkspaceTypeSelectorValue;
  onChange: (next: WorkspaceTypeSelectorValue) => void;
  disabled?: boolean;
  /** When set, only these types are rendered (NGB-046 / NG-775). */
  allowedTypes?: WorkspaceTypeSelectorValue[];
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const visibleOptions = useMemo(() => {
    if (!allowedTypes?.length) return WORKSPACE_TYPE_OPTIONS;
    const allowed = new Set(allowedTypes);
    return WORKSPACE_TYPE_OPTIONS.filter((o) => allowed.has(o.value));
  }, [allowedTypes]);

  const selected = useMemo(
    () => visibleOptions.find((o) => o.value === value) || visibleOptions[0] || WORKSPACE_TYPE_OPTIONS[0],
    [value, visibleOptions]
  );
  const SelectedIcon = selected.icon || FolderClock;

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
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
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
          <span style={{ minWidth: 0, textAlign: 'left' }}>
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
            {selected.description ? (
              <span
                style={{
                  display: 'block',
                  fontSize: 12,
                  color: '#667085',
                  marginTop: 2,
                  lineHeight: 1.35,
                }}
              >
                {selected.description}
              </span>
            ) : null}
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
            maxHeight: 360,
            overflowY: 'auto',
          }}
        >
          {visibleOptions.map((opt) => {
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
                <span style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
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
                      marginTop: 1,
                    }}
                  >
                    <Icon size={16} />
                  </span>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 500, color: '#111827' }}>
                      {opt.label}
                    </span>
                    {opt.description ? (
                      <span style={{ display: 'block', fontSize: 12, color: '#667085', marginTop: 2, lineHeight: 1.35 }}>
                        {opt.description}
                      </span>
                    ) : null}
                  </span>
                </span>
                {isSelected ? (
                  <Check size={16} style={{ color: '#111827', flex: '0 0 auto', marginTop: 4 }} />
                ) : (
                  <span style={{ width: 16 }} />
                )}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
