import { useEffect, useMemo, useRef, useState } from 'react';
import { Shapes } from 'lucide-react';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import ActivityTypeTagSelector, {
  type ActivityTypeTagOption,
} from '../../../shared/components/ActivityTypeTagSelector';

export type ActivityTypeOption = {
  id: string;
  key: string;
  name: string;
  icon?: string | null;
  color?: string | null;
  level?: number;
  usageCount?: number;
};

type Props = {
  workspaceId: string;
  level?: number | null;
  value: string;
  onChange: (activityTypeId: string, typeName?: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** `badge` = dark breadcrumb pill (edition); `field` = full filter-style control (create). */
  variant?: 'badge' | 'field';
};

export default function ActivityTypeIdPicker({
  workspaceId,
  level,
  value,
  onChange,
  disabled = false,
  placeholder = 'Select type',
  variant = 'field',
}: Props) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
  const [types, setTypes] = useState<ActivityTypeOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!workspaceId) {
      setTypes([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const qs =
          level != null && !Number.isNaN(level) ? `?level=${encodeURIComponent(String(level))}` : '';
        const res = await fetch(
          `${base}/api/workspaces/${workspaceId}/activity-type-options${qs}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!res.ok) {
          if (!cancelled) setTypes([]);
          return;
        }
        const data = await res.json();
        if (!cancelled) setTypes(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setTypes([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, level, base]);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const tagOptions: ActivityTypeTagOption[] = types.map((t) => ({
    key: t.key,
    name: t.name,
    icon: t.icon,
    color: t.color,
  }));

  const selected = types.find((t) => t.id === value) ?? null;
  const selectedKey = selected?.key ?? null;

  const filtered = useMemo(() => {
    if (!query.trim()) return types;
    const normalized = query.trim().toLowerCase();
    return types.filter((t) => `${t.name} ${t.key}`.toLowerCase().includes(normalized));
  }, [types, query]);

  const pickType = (type: ActivityTypeOption) => {
    onChange(type.id, type.name);
    setOpen(false);
    setQuery('');
  };

  if (variant === 'badge') {
    return (
      <div ref={wrapperRef} style={badgeContainerStyle}>
        <button
          type="button"
          style={{
            ...typeBadgeButtonStyle,
            ...(disabled || loading ? { opacity: 0.65, cursor: 'not-allowed' } : null),
          }}
          disabled={disabled || loading}
          onClick={() => {
            if (disabled || loading) return;
            setOpen((v) => !v);
          }}
          title="Change activity type"
        >
          {selected?.name || placeholder}
        </button>
        {open && !disabled && !loading && (
          <div style={badgeDropdownStyle}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search types…"
              style={searchStyle}
              autoFocus
            />
            <div style={listStyle}>
              {filtered.map((t) => {
                const Icon = getLucideIconByName(t.icon);
                const iconColor =
                  typeof t.color === 'string' && t.color.trim().startsWith('#')
                    ? t.color.trim()
                    : '#667085';
                const isSelected = t.id === value;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickType(t)}
                    style={{ ...itemStyle, ...(isSelected ? selectedItemStyle : null) }}
                  >
                    <span style={{ ...itemIconStyle, color: iconColor }}>
                      {Icon ? <Icon size={16} /> : <Shapes size={16} />}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{t.name}</span>
                  </button>
                );
              })}
              {filtered.length === 0 ? <div style={emptyStyle}>No types found</div> : null}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <ActivityTypeTagSelector
      types={tagOptions}
      value={selectedKey}
      onChange={(key) => {
        if (!key) return;
        const match = types.find((t) => t.key === key);
        if (match) onChange(match.id, match.name);
      }}
      placeholder={loading ? 'Loading…' : placeholder}
      disabled={disabled || loading}
      allowClear={false}
      multiple={false}
    />
  );
}

const badgeContainerStyle: React.CSSProperties = {
  position: 'relative',
  display: 'inline-flex',
  verticalAlign: 'middle',
};

const typeBadgeButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 8px',
  borderRadius: 999,
  background: '#111827',
  color: '#fff',
  fontSize: 12,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
  lineHeight: 1.4,
};

const badgeDropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  minWidth: 220,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  boxShadow: '0 10px 25px rgba(0,0,0,0.10)',
  zIndex: 200,
};

const searchStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  outline: 'none',
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  fontSize: 13,
  boxSizing: 'border-box',
};

const listStyle: React.CSSProperties = { maxHeight: 260, overflow: 'auto' };

const itemStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  cursor: 'pointer',
  textAlign: 'left',
};

const selectedItemStyle: React.CSSProperties = { background: '#F9FAFB' };

const itemIconStyle: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 8,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const emptyStyle: React.CSSProperties = { padding: '12px 12px', fontSize: 13, color: '#667085' };
