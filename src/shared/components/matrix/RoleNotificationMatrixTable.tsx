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

function inferCategoryIdFromEventType(eventType: string): NotificationMatrixCategoryId {
  if (eventType.startsWith('WORKSPACE_')) return 'workspace';
  if (eventType.startsWith('BOARD')) return 'boards';
  return 'activities';
}

function rowCategoryId(row: RoleNotificationMatrixRow): NotificationMatrixCategoryId {
  const id = row.categoryId;
  if (id && (NOTIFICATION_MATRIX_CATEGORY_ORDER as readonly string[]).includes(id)) {
    return id;
  }
  return inferCategoryIdFromEventType(row.eventType);
}

export type RoleNotificationMatrixRow = {
  eventType: string;
  label: string;
  /** Mirrors nogira-core catalog; UI falls back to prefix inference when absent. */
  categoryId?: NotificationMatrixCategoryId;
  guest: boolean;
  member: boolean;
  manager: boolean;
  owner: boolean;
  disableGuest?: boolean;
};

export type RoleNotificationMatrixTableProps = {
  rows: RoleNotificationMatrixRow[];
  readOnly: boolean;
  saving: boolean;
  onCellChange: (eventType: string, role: 'guest' | 'member' | 'manager' | 'owner', value: boolean) => void;
  'aria-label'?: string;
};

const ROLES = ['guest', 'member', 'manager', 'owner'] as const;

export default function RoleNotificationMatrixTable({
  rows,
  readOnly,
  saving,
  onCellChange,
  'aria-label': ariaLabel,
}: RoleNotificationMatrixTableProps) {
  const buckets = useMemo(() => {
    const map = new Map<NotificationMatrixCategoryId, RoleNotificationMatrixRow[]>();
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
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ ...thStyle, textAlign: 'left', minWidth: 220 }}>Notification</th>
            <th style={thStyle}>Guest</th>
            <th style={thStyle}>Member</th>
            <th style={thStyle}>Manager</th>
            <th style={thStyle}>Owner</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map(({ id, label, rows: sectionRows }) =>
            sectionRows.length === 0 ? null : (
              <Fragment key={id}>
                <tr style={categoryRowStyle}>
                  <td colSpan={5} style={categoryLabelStyle}>
                    {label}
                  </td>
                </tr>
                {sectionRows.map((row) => (
                  <tr key={row.eventType} style={{ borderBottom: '1px solid #F2F4F7' }}>
                    <td style={rowLabelStyle}>{row.label}</td>
                    {ROLES.map((role) => {
                      const guestDisabled = role === 'guest' && row.disableGuest;
                      const disabled = readOnly || saving || guestDisabled;
                      return (
                        <td key={role} style={cellStyle}>
                          <MatrixCheckbox
                            checked={row[role]}
                            disabled={disabled}
                            onChange={(v) => onCellChange(row.eventType, role, v)}
                            aria-label={`${row.label} — ${role}`}
                            title={guestDisabled ? 'Guest delivery is not available for this notification type' : undefined}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ),
          )}
        </tbody>
      </table>
    </MatrixTableShell>
  );
}
