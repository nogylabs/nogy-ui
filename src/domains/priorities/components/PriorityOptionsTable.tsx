import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';

export type PriorityOptionRow = {
  id?: string;
  key?: string;
  name: string;
  color: string | null;
  weight: number;
  isDefault: boolean;
};

type Props = {
  options: PriorityOptionRow[];
  readOnly: boolean;
  saving?: boolean;
  onChange: (next: PriorityOptionRow[]) => void;
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 13,
};

const thStyle: React.CSSProperties = {
  textAlign: 'left',
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  color: '#667085',
  fontWeight: 600,
  fontSize: 12,
};

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid #F2F4F7',
  verticalAlign: 'middle',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 13,
};

function sortedOptions(options: PriorityOptionRow[]): PriorityOptionRow[] {
  return [...options].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return a.name.localeCompare(b.name);
  });
}

export default function PriorityOptionsTable({ options, readOnly, saving, onChange }: Props) {
  const rows = sortedOptions(options);

  const updateRow = (index: number, patch: Partial<PriorityOptionRow>) => {
    const sorted = sortedOptions(options);
    const target = sorted[index];
    const next = options.map((o) => (o === target || (o.id && o.id === target.id) ? { ...o, ...patch } : o));
    onChange(next);
  };

  const setDefault = (index: number) => {
    const sorted = sortedOptions(options);
    const target = sorted[index];
    onChange(
      options.map((o) => ({
        ...o,
        isDefault: Boolean(o === target || (o.id && target.id && o.id === target.id)),
      })),
    );
  };

  const addRow = () => {
    onChange([
      ...options,
      {
        name: 'New priority',
        color: '#6C8EBF',
        weight: 15,
        isDefault: options.length === 0,
      },
    ]);
  };

  const removeRow = (index: number) => {
    const sorted = sortedOptions(options);
    const target = sorted[index];
    const next = options.filter((o) => o !== target && o.id !== target.id);
    if (target.isDefault && next.length > 0) {
      next[0] = { ...next[0], isDefault: true };
    }
    onChange(next);
  };

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Default</th>
            <th style={thStyle}>Name</th>
            <th style={thStyle}>Color</th>
            <th style={thStyle}>Weight</th>
            <th style={thStyle}>Preview</th>
            {!readOnly ? <th style={thStyle} /> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={row.id || `new-${idx}-${row.name}`}>
              <td style={tdStyle}>
                <input
                  type="radio"
                  name="priority-default"
                  checked={row.isDefault}
                  disabled={readOnly || saving}
                  onChange={() => setDefault(idx)}
                />
              </td>
              <td style={tdStyle}>
                {readOnly ? (
                  row.name
                ) : (
                  <input
                    style={inputStyle}
                    value={row.name}
                    disabled={saving}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                  />
                )}
              </td>
              <td style={tdStyle}>
                {readOnly ? (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 20,
                      height: 20,
                      borderRadius: 4,
                      background: row.color || '#6C8EBF',
                    }}
                  />
                ) : (
                  <input
                    type="color"
                    value={row.color || '#6C8EBF'}
                    disabled={saving}
                    onChange={(e) => updateRow(idx, { color: e.target.value })}
                    style={{ width: 48, height: 36, border: '1px solid #EAECF0', borderRadius: 6 }}
                  />
                )}
              </td>
              <td style={tdStyle}>
                {readOnly ? (
                  row.weight
                ) : (
                  <input
                    type="number"
                    min={0}
                    step={10}
                    style={{ ...inputStyle, maxWidth: 100 }}
                    value={row.weight}
                    disabled={saving}
                    onChange={(e) => updateRow(idx, { weight: Number(e.target.value) })}
                  />
                )}
              </td>
              <td style={tdStyle}>
                <PriorityOptionLabel label={row.name} color={row.color} size={20} />
              </td>
              {!readOnly ? (
                <td style={tdStyle}>
                  <button
                    type="button"
                    disabled={saving || row.isDefault}
                    onClick={() => removeRow(idx)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: row.isDefault ? '#98A2B3' : '#B42318',
                      cursor: row.isDefault ? 'not-allowed' : 'pointer',
                      fontSize: 12,
                    }}
                  >
                    Remove
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      {!readOnly ? (
        <button
          type="button"
          disabled={saving}
          onClick={addRow}
          style={{
            marginTop: 12,
            padding: '8px 12px',
            fontSize: 13,
            border: '1px solid #EAECF0',
            borderRadius: 6,
            background: 'var(--ng-surface-panel, #fff)',
            cursor: 'pointer',
          }}
        >
          Add priority
        </button>
      ) : null}
      <p style={{ marginTop: 12, fontSize: 12, color: '#667085' }}>
        Sorted by weight (highest first). Use gaps (0, 10, 20, …) so new levels can be inserted later. Option keys are
        fixed after creation.
      </p>
    </div>
  );
}
