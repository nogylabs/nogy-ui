import type {ReactNode} from 'react';
export default function RecordTable({children,footer,minWidth='100%'}:{children:ReactNode;footer?:ReactNode;minWidth?:string|number}){
  return <div style={tableContainerStyle}>
    <table style={{...tableStyle,minWidth}}>{children}</table>{footer}
  </div>
}
export const tableContainerStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 8, overflowX: 'auto', overflowY: 'visible', width: '100%' };
export const tableStyle: React.CSSProperties = { width: 'max-content', minWidth: '100%', borderCollapse: 'collapse' };
export const tableHeaderRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
export const tableHeaderStyle: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase' };
export const tableRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0', cursor: 'pointer' };
export const tableCellStyle: React.CSSProperties = { padding: '10px 12px' };
export const statusBadgeStyle: React.CSSProperties = { display: 'inline-block', padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 500 };

