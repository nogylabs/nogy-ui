import { Fragment, useMemo } from 'react';
import MatrixCheckbox from '../MatrixCheckbox';
import MatrixTableShell from './MatrixTableShell';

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
const categoryRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};
const categoryLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#475467',
  padding: '8px 10px',
  letterSpacing: 0.02,
};

const NOTIFICATION_MATRIX_CATEGORY_ORDER = ['workspace', 'activities', 'boards'] as const;
export type NotificationMatrixCategoryId = (typeof NOTIFICATION_MATRIX_CATEGORY_ORDER)[number];

const NOTIFICATION_MATRIX_CATEGORY_LABELS: Record<NotificationMatrixCategoryId, string> = {
  workspace: 'Workspace',
  activities: 'Activities',
  boards: 'Boards',
};

/** Human labels for persisted `recipientKey` values (NG-098 / NG-788). */
export const NOTIFICATION_RECIPIENT_COLUMN_LABELS: Record<string, string> = {
  affected_user: 'Affected user',
  managers: 'Managers',
  owner: 'Owner',
  reporter: 'Reporter',
  assignee: 'Assignee',
  members: 'Members',
  mentioned_user: 'Mentioned user',
};

function inferCategoryIdFromEventType(eventType: string): NotificationMatrixCategoryId {
  if (eventType.startsWith('WORKSPACE_')) return 'workspace';
  if (eventType.startsWith('BOARD')) return 'boards';
  return 'activities';
}

function rowCategoryId(row: NotificationRecipientMatrixRow): NotificationMatrixCategoryId {
  const id = row.categoryId;
  if (id && (NOTIFICATION_MATRIX_CATEGORY_ORDER as readonly string[]).includes(id)) {
    return id;
  }
  return inferCategoryIdFromEventType(row.eventType);
}

export type NotificationRecipientMatrixRow = {
  eventType: string;
  label: string;
  categoryId?: NotificationMatrixCategoryId;
  recipientKeys?: readonly string[];
  recipients: Record<string, boolean>;
};

export type NotificationRecipientMatrixTableProps = {
  rows: NotificationRecipientMatrixRow[];
  readOnly: boolean;
  saving: boolean;
  onCellChange: (eventType: string, recipientKey: string, value: boolean) => void;
  'aria-label'?: string;
};

function columnKeysForRow(row: NotificationRecipientMatrixRow): string[] {
  if (row.recipientKeys && row.recipientKeys.length > 0) return [...row.recipientKeys];
  return Object.keys(row.recipients || {});
}

export default function NotificationRecipientMatrixTable({
  rows,
  readOnly,
  saving,
  onCellChange,
  'aria-label': ariaLabel,
}: NotificationRecipientMatrixTableProps) {
  const buckets = useMemo(() => {
    const map = new Map<NotificationMatrixCategoryId, NotificationRecipientMatrixRow[]>();
    for (const c of NOTIFICATION_MATRIX_CATEGORY_ORDER) {
      map.set(c, []);
    }
    for (const row of rows) {
      map.get(rowCategoryId(row))!.push(row);
    }
    return NOTIFICATION_MATRIX_CATEGORY_ORDER.map((id) => ({
      id,
      label: NOTIFICATION_MATRIX_CATEGORY_LABELS[id],
      rows: map.get(id)!,
    }));
  }, [rows]);

  return (
    <MatrixTableShell aria-label={ariaLabel}>
      {buckets.map(({ id, label, rows: sectionRows }) => {
        if (sectionRows.length === 0) return null;
        const keys = [...new Set(sectionRows.flatMap((r) => columnKeysForRow(r)))];
        const colCount = keys.length + 1;
        return (
          <Fragment key={id}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 13,
                marginBottom: 20,
              }}
            >
              <thead>
                <tr style={categoryRowStyle}>
                  <th
                    colSpan={colCount}
                    style={{ ...categoryLabelStyle, textAlign: 'left' }}
                  >
                    {label}
                  </th>
                </tr>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'left', minWidth: 220 }}>Notification</th>
                  {keys.map((key) => (
                    <th key={key} style={thStyle}>
                      {NOTIFICATION_RECIPIENT_COLUMN_LABELS[key] ?? key.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sectionRows.map((row) => (
                    <tr key={row.eventType} style={{ borderBottom: '1px solid #F2F4F7' }}>
                      <td style={rowLabelStyle}>{row.label}</td>
                      {keys.map((recipientKey) => {
                        const checked = Boolean(row.recipients[recipientKey]);
                        const disabled = readOnly || saving;
                        return (
                          <td key={recipientKey} style={cellStyle}>
                            <MatrixCheckbox
                              checked={checked}
                              disabled={disabled}
                              onChange={(v) => onCellChange(row.eventType, recipientKey, v)}
                              aria-label={`${row.label} — ${NOTIFICATION_RECIPIENT_COLUMN_LABELS[recipientKey] ?? recipientKey}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
              </tbody>
            </table>
          </Fragment>
        );
      })}
    </MatrixTableShell>
  );
}
