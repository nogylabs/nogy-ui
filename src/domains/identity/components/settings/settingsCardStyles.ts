import type { CSSProperties } from 'react';

export const cardShellStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 10,
  boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
  marginBottom: 18,
};

export const cardHeaderStyle: CSSProperties = {
  padding: '16px 16px 0',
};

export const cardTitleStyle: CSSProperties = {
  fontSize: 16,
  fontWeight: 700,
  color: 'var(--ng-fg, #111827)',
  marginBottom: 4,
};

export const cardSubtitleStyle: CSSProperties = {
  fontSize: 13,
  color: 'var(--ng-fg-muted, #667085)',
  lineHeight: 1.5,
};

export const cardBodyStyle: CSSProperties = {
  padding: 16,
};

export const inputStyle: CSSProperties = {
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
  flex: 1,
  maxWidth: 300,
};

export const cancelTextStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#667085',
  cursor: 'pointer',
  fontSize: 14,
};
