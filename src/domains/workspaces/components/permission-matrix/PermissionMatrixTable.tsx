import MatrixCheckbox from '../../../../shared/components/MatrixCheckbox';
import MatrixTableShell from '../../../../shared/components/matrix/MatrixTableShell';
import type { MatrixPermissionRow } from './permission-matrix.types';

const cellStyle: React.CSSProperties = { textAlign: 'center', padding: '10px 8px' };
const thStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
  textAlign: 'center',
  padding: '8px',
  borderBottom: '1px solid #EAECF0',
};
const rowLabelStyle: React.CSSProperties = { fontSize: 13, color: '#111827', fontWeight: 500, padding: '10px 8px' };

export type PermissionMatrixTableProps = {
  rows: MatrixPermissionRow[];
  readOnly: boolean;
  saving: boolean;
  disableGuestColumn?: boolean;
  onCellChange: (permissionCode: string, role: 'guest' | 'member' | 'manager', value: boolean) => void;
  'aria-label'?: string;
};

export default function PermissionMatrixTable({
  rows,
  readOnly,
  saving,
  disableGuestColumn = false,
  onCellChange,
  'aria-label': ariaLabel,
}: PermissionMatrixTableProps) {
  return (
    <MatrixTableShell aria-label={ariaLabel}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ ...thStyle, textAlign: 'left', minWidth: 220 }}>Permission</th>
            <th style={thStyle}>Guest</th>
            <th style={thStyle}>Member</th>
            <th style={thStyle}>Manager</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.permissionCode} style={{ borderBottom: '1px solid #F2F4F7' }}>
              <td style={rowLabelStyle}>{row.label}</td>
              {(['guest', 'member', 'manager'] as const).map((role) => (
                <td key={role} style={cellStyle}>
                  <MatrixCheckbox
                    checked={row[role]}
                    disabled={readOnly || saving || (role === 'guest' && disableGuestColumn)}
                    onChange={(v) => onCellChange(row.permissionCode, role, v)}
                    aria-label={`${row.label} — ${role}`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </MatrixTableShell>
  );
}
