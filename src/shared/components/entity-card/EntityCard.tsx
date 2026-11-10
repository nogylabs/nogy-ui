import type { LucideIcon } from 'lucide-react';
import { MoreVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export type EntityCardStat = {
  icon: LucideIcon;
  label: string;
  value: string | number;
};

export type EntityCardAction = {
  icon: LucideIcon;
  ariaLabel: string;
  onClick: (e: React.MouseEvent) => void;
  tone?: 'default' | 'warning';
  disabled?: boolean;
};

export type EntityCardProps = {
  icon: React.ReactNode;
  title: React.ReactNode;
  updatedLabel?: string;
  description?: React.ReactNode;
  stats?: EntityCardStat[];
  actions?: EntityCardAction[];
  menuItems?: Array<{
    label: string;
    icon: LucideIcon;
    onClick: () => void;
    tone?: 'default' | 'danger';
    disabled?: boolean;
  }>;
  onClick?: () => void;
};

export default function EntityCard({
  icon,
  title,
  updatedLabel,
  description,
  stats,
  actions,
  menuItems,
  onClick,
}: EntityCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (!menuWrapRef.current) return;
      if (!menuWrapRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const hasMenu = Boolean(menuItems && menuItems.length > 0);

  return (
    <div
      style={cardStyle}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div style={iconTileStyle}>{icon}</div>
            <div style={{ minWidth: 0 }}>
              <div style={titleStyle}>{title}</div>
              {updatedLabel ? <div style={updatedStyle}>{updatedLabel}</div> : null}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {(actions || []).map((a, idx) => (
              <button
                key={idx}
                type="button"
                  style={{
                    ...iconBtnStyle,
                    color: a.tone === 'warning' ? '#EAB308' : '#667085',
                    cursor: a.disabled ? 'not-allowed' : 'pointer',
                    opacity: a.disabled ? 0.6 : 1,
                  }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!a.disabled) a.onClick(e);
                }}
                aria-label={a.ariaLabel}
                disabled={a.disabled}
              >
                <a.icon size={16} fill={a.tone === 'warning' ? 'currentColor' : 'none'} />
              </button>
            ))}

            <div ref={menuWrapRef} style={{ position: 'relative' }}>
              <button
                type="button"
                style={{
                  ...iconBtnStyle,
                  cursor: hasMenu ? 'pointer' : 'not-allowed',
                  opacity: hasMenu ? 1 : 0.6,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!hasMenu) return;
                  setMenuOpen((v) => !v);
                }}
                aria-label={hasMenu ? 'Entity actions' : 'Entity actions (disabled)'}
                disabled={!hasMenu}
              >
                <MoreVertical size={16} />
              </button>

              {hasMenu && menuOpen ? (
                <div style={menuStyle} onClick={(e) => e.stopPropagation()}>
                  {menuItems!.map((mi) => (
                    <button
                      key={mi.label}
                      type="button"
                      style={{
                        ...menuItemStyle,
                        color: mi.tone === 'danger' ? '#B42318' : '#111827',
                        opacity: mi.disabled ? 0.45 : 1,
                        cursor: mi.disabled ? 'not-allowed' : 'pointer',
                      }}
                      disabled={mi.disabled}
                      onClick={() => {
                        if (mi.disabled) return;
                        setMenuOpen(false);
                        mi.onClick();
                      }}
                    >
                      <mi.icon size={16} />
                      <span>{mi.label}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {description !== undefined ? (
          <div style={{ fontSize: 13, color: '#667085', marginTop: 10, minHeight: 38 }}>
            {description}
          </div>
        ) : null}

        {stats && stats.length ? (
          <div style={statsRowStyle}>
            {stats.map((s) => (
              <div key={s.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <s.icon size={16} />
                <span>
                  {s.value} {s.label}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  border: '1px solid var(--ng-border, #EAECF0)',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #FFFFFF)',
  color: 'var(--ng-fg, #111827)',
  cursor: 'pointer',
  boxShadow: '0 1px 2px rgba(16, 24, 40, 0.06)',
  transition: 'all 0.15s ease',
};

const iconTileStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 10,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'var(--ng-hover, #F2F4F7)',
  color: 'var(--ng-fg, #344054)',
  flexShrink: 0,
};

const titleStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 800,
  color: 'var(--ng-fg, #111827)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const updatedStyle: React.CSSProperties = {
  fontSize: 12,
  color: 'var(--ng-fg-muted, #667085)',
  marginTop: 2,
};

const statsRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 14,
  marginTop: 12,
  color: 'var(--ng-fg-muted, #667085)',
  fontSize: 13,
};

const iconBtnStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #FFFFFF)',
};

const menuStyle: React.CSSProperties = {
  position: 'absolute',
  top: 36,
  right: 0,
  minWidth: 180,
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.12)',
  padding: 6,
  zIndex: 10,
};

const menuItemStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  background: 'transparent',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 10px',
  borderRadius: 8,
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 700,
  textAlign: 'left',
};

