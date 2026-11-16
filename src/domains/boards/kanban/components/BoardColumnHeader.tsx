import type { CSSProperties } from 'react';
import type { ColumnSelectState } from '../../hooks/useBoardActivitySelection';

type Props = {
  title: string;
  subtitle: string;
  selectState: ColumnSelectState;
  eligibleCount: number;
  onToggleSelectAll: () => void;
  /** When false, hide master checkbox (e.g. during drag drop-target mode). */
  showSelectAll?: boolean;
};

/** Column title + count + accessible master checkbox (NGDEV-372-P2). */
export default function BoardColumnHeader({
  title,
  subtitle,
  selectState,
  eligibleCount,
  onToggleSelectAll,
  showSelectAll = true,
}: Props) {
  const disabled = eligibleCount === 0;
  const checked = selectState === 'all' && eligibleCount > 0;
  const indeterminate = selectState === 'some';

  return (
    <div style={headerStyle}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, flex: 1, minWidth: 0 }}>
        {showSelectAll ? (
          <input
            type="checkbox"
            checked={checked}
            ref={(el) => {
              if (el) el.indeterminate = indeterminate;
            }}
            disabled={disabled}
            onChange={onToggleSelectAll}
            aria-label={
              disabled
                ? `No activities in ${title}`
                : `Select all ${eligibleCount} loaded activities in ${title}`
            }
            title={
              disabled
                ? 'No activities in this column'
                : 'Select all loaded activities in this column'
            }
            style={checkboxStyle}
          />
        ) : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={titleStyle}>{title}</h3>
          <p style={subtitleStyle}>{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

const headerStyle: CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 14,
  fontWeight: 600,
  color: '#111827',
};

const subtitleStyle: CSSProperties = {
  margin: '4px 0 0',
  fontSize: 12,
  color: '#667085',
};

const checkboxStyle: CSSProperties = {
  marginTop: 2,
  width: 14,
  height: 14,
  cursor: 'pointer',
  flexShrink: 0,
};
