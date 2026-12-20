import type {CSSProperties,ReactNode} from 'react';
import {useCancelOnEscape} from '../../../shared/hooks/useCancelOnEscape';
export function CatalogueSheet({children,close}:{children:ReactNode;close:()=>void}){
  useCancelOnEscape(true,close);
  return <div style={sheetOverlayStyle} onClick={close}>
    <aside style={sheetStyle} onClick={e=>e.stopPropagation()} aria-label="Catalogue detail">
      {children}
    </aside>
  </div>
}
export const tableCardStyle: CSSProperties = {
  background: 'var(--ng-surface, #fff)',
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 12,
  overflowX:'auto',
};
export const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '12px 14px',
  fontSize: 12,
  fontWeight: 600,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: 0.3,
};
export const tdStyle: CSSProperties = {
  padding: '12px 14px',
  fontSize: 14,
  verticalAlign: 'middle',
};
export const emptyCellStyle: CSSProperties = {
  padding: 40,
  textAlign: 'center',
  color: '#94a3b8',
};
export const sheetOverlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.35)',
  zIndex: 900,
  display: 'flex',
  justifyContent: 'flex-end',
};
export const sheetStyle: CSSProperties = {
  width: 'min(520px, 100%)',
  height: '100%',
  background: 'var(--ng-surface, #fff)',
  boxShadow: '-12px 0 40px rgba(15,23,42,0.18)',
  padding: 24,
  overflowY: 'auto',
  boxSizing: 'border-box',
};