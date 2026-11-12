import type { CSSProperties, ReactNode } from 'react';

export function SettingsCardShell({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        background: 'var(--ng-surface-panel, #fff)',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export const settingsSectionHeaderStyle: CSSProperties = {
  padding: '14px 16px',
  borderBottom: '1px solid #EAECF0',
  fontWeight: 700,
  fontSize: 14,
  color: '#111827',
};

export const settingsSectionTitleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: '#111827',
  marginBottom: 2,
};

export const settingsSectionSubtitleStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
  marginBottom: 10,
};

export const settingsInfoCellLabelStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
  marginBottom: 8,
};

export const settingsFieldCardStyle: CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 10,
  padding: 16,
  minHeight: 88,
  background: 'var(--ng-surface-panel, #fff)',
};
