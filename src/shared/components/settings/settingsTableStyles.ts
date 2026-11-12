import type { CSSProperties } from 'react';

export const settingsCreateBtnStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '10px 16px',
  borderRadius: 8,
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  fontSize: 14,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
};

export const settingsTableContainerStyle: CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  overflow: 'hidden',
  marginTop: 20,
};

export const settingsTableStyle: CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

export const settingsHeaderRowStyle: CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

export const settingsHeaderCellStyle: CSSProperties = {
  padding: '12px 16px',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textAlign: 'left',
};

export const settingsRowStyle: CSSProperties = {
  borderBottom: '1px solid #EAECF0',
};

export const settingsCellStyle: CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#344054',
};

export const settingsBadgeStyle: CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  display: 'inline-block',
};
