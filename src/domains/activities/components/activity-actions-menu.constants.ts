import type { CSSProperties } from 'react';

/** Archive action accent — danger red (NG-715-P6). */
export const ARCHIVE_ITEM_COLOR = '#B42318';

export const activityActionsMenuPanelStyle: CSSProperties = {
  minWidth: 180,
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 12px 30px rgba(16,24,40,0.12)',
  overflow: 'hidden',
};

export const activityActionsMenuItemStyle: CSSProperties = {
  width: '100%',
  border: 'none',
  background: '#FFFFFF',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  cursor: 'pointer',
  fontSize: 13,
  color: '#111827',
  textAlign: 'left',
};
