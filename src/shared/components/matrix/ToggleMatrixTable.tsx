import MatrixCheckbox from '../MatrixCheckbox';
import MatrixTableShell from './MatrixTableShell';

export type ToggleMatrixRow = {
  eventKey: string;
  label: string;
  description?: string;
  emailEnabled: boolean;
};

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
const descStyle: React.CSSProperties = { fontSize: 12, color: '#667085', fontWeight: 400, marginTop: 4 };

type Props = {
  title: string;
  rows: ToggleMatrixRow[];
  readOnly: boolean;
  disabled?: boolean;
  onToggle: (eventKey: string, value: boolean) => void;
};

/** System notification policy: one “Email” column (NG-097). */
export default function ToggleMatrixTable({ title, rows, readOnly, disabled, onToggle }: Props) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h4 style={{ fontSize: 14, fontWeight: 600, color: '#344054', margin: '0 0 10px 0' }}>{title}</h4>
      <MatrixTableShell aria-label={title}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'left', minWidth: 260 }}>Event</th>
              <th style={thStyle}>Email enabled</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.eventKey} style={{ borderBottom: '1px solid #F2F4F7' }}>
                <td style={rowLabelStyle}>
                  <div>{row.label}</div>
                  {row.description ? <div style={descStyle}>{row.description}</div> : null}
                </td>
                <td style={cellStyle}>
                  <MatrixCheckbox
                    checked={row.emailEnabled}
                    disabled={readOnly || disabled}
                    onChange={(v) => onToggle(row.eventKey, v)}
                    aria-label={`${row.label} — email enabled`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </MatrixTableShell>
    </div>
  );
}
