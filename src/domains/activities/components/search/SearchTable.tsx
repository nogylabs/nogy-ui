import { useLayoutEffect, useMemo, useState } from 'react';
import { ArrowUpDown, ChevronDown, ChevronUp, MoreHorizontal } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import StatusLabel from '../../../../shared/components/StatusLabel';
import { NgLoading } from '../../../../shared/loading';
import ActivityOptionalColumnCell from '../ActivityOptionalColumnCell';
import ActivityRowKebabMenu from '../ActivityRowKebabMenu';
import type { ActivityOptionalColumnFields } from '../../lib/activityTableColumns';
import { activityTableMinWidth } from '../../lib/activityTableLayout';

type ActivityRow = ActivityOptionalColumnFields & {
  id: string;
  key: string;
  summary: string;
  createdAt?: string;
  updatedAt: string;
  lastActivityAt?: string | null;
  workspace?: { id: string; slug: string; name: string };
  activityType: { key: string; name: string; icon?: string; color?: string };
  currentStatus: { key: string; name: string; color?: string; category: string };
  reporter: { id: string; email: string; fullName?: string };
  assignee?: { id: string; email: string; fullName?: string } | null;
};

type Props = {
  items: ActivityRow[];
  columns: string[];
  loading?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSortChange?: (sort: string) => void;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onRowClick?: (activityId: string) => void;
  onArchiveClick?: (activityId: string) => void;
  onMoveClick?: (activityId: string) => void;
  onCloneClick?: (activityId: string) => void;
};

const renderIcon = (iconName: string | null | undefined, color?: string | null) => {
  if (!iconName) return null;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return null;
  return <IconComponent size={16} style={{ color: color || 'currentColor' }} />;
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString();
};

export default function SearchTable({
  items,
  columns,
  loading = false,
  sortBy = 'updatedAt',
  sortOrder = 'desc',
  onSortChange,
  selectedIds = [],
  onSelectionChange,
  onRowClick,
  onArchiveClick,
  onMoveClick,
  onCloneClick,
}: Props) {
  const [openMenuForId, setOpenMenuForId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!openMenuForId) return;
    const close = () => {
      setOpenMenuForId(null);
      setMenuPos(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [openMenuForId]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allOnPageSelected = useMemo(() => (items.length > 0 ? items.every((a) => selectedSet.has(a.id)) : false), [items, selectedSet]);
  const someOnPageSelected = useMemo(() => items.some((a) => selectedSet.has(a.id)), [items, selectedSet]);

  const displayColumns = useMemo(() => {
    // Workspace is mandatory for global search UX
    const base = columns.includes('Workspace') ? columns : ['Workspace', ...columns];
    return base;
  }, [columns]);

  const tableMinWidth = useMemo(() => activityTableMinWidth(displayColumns.length + 1), [displayColumns.length]);

  return (
    <div style={tableContainerStyle}>
      <ActivityRowKebabMenu
        open={!!openMenuForId}
        position={menuPos}
        onClose={() => {
          setOpenMenuForId(null);
          setMenuPos(null);
        }}
        onMove={
          onMoveClick && openMenuForId
            ? () => onMoveClick(openMenuForId)
            : undefined
        }
        onClone={
          onCloneClick && openMenuForId
            ? () => onCloneClick(openMenuForId)
            : undefined
        }
        onArchive={
          onArchiveClick && openMenuForId
            ? () => onArchiveClick(openMenuForId)
            : undefined
        }
        cloneDisabled={!onCloneClick}
        cloneDisabledTitle={onCloneClick ? undefined : 'Clone is not available from search yet'}
      />
      {loading && items.length === 0 ? (
        <NgLoading variant="skeleton" layout="activity-table" label="Loading…" style={{ minWidth: tableMinWidth }} />
      ) : (
      <table style={{ ...tableStyle, minWidth: tableMinWidth }}>
        <thead>
          <tr style={tableHeaderRowStyle}>
            <th style={{ ...tableHeaderStyle, width: 42, padding: '10px 10px' }}>
              <input
                type="checkbox"
                checked={allOnPageSelected}
                ref={(el) => {
                  if (!el) return;
                  el.indeterminate = !allOnPageSelected && someOnPageSelected;
                }}
                onChange={(e) => {
                  const shouldSelect = e.target.checked;
                  if (shouldSelect) {
                    const merged = new Set(selectedIds);
                    for (const a of items) merged.add(a.id);
                    onSelectionChange?.([...merged]);
                  } else {
                    const remaining = selectedIds.filter((id) => !items.some((a) => a.id === id));
                    onSelectionChange?.(remaining);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                aria-label="Select all on page"
              />
            </th>
            {displayColumns.map((col) => {
              const sortKey = columnToSortKey[col] || null;
              const isSortable = Boolean(sortKey);
              const isActive = isSortable && sortKey === sortBy;
              const activeOrder = sortOrder;

              return (
                <th
                  key={col}
                  style={{
                    ...tableHeaderStyle,
                    cursor: isSortable ? 'pointer' : 'default',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                    minWidth: 96,
                  }}
                  onClick={() => {
                    if (!isSortable) return;
                    // Priority first click = high→low (desc), matching Kanban/Scrum (NG-744 / NGB-094).
                    let nextOrder: 'asc' | 'desc';
                    if (!isActive) {
                      nextOrder = sortKey === 'priority' ? 'desc' : 'asc';
                    } else {
                      nextOrder = activeOrder === 'asc' ? 'desc' : 'asc';
                    }
                    onSortChange?.(`${sortKey}:${nextOrder}`);
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span>{col}</span>
                    {isSortable ? (
                      isActive ? (
                        activeOrder === 'asc' ? (
                          <ChevronUp size={14} style={{ color: '#667085' }} />
                        ) : (
                          <ChevronDown size={14} style={{ color: '#667085' }} />
                        )
                      ) : (
                        <ArrowUpDown size={14} style={{ color: '#98A2B3' }} />
                      )
                    ) : null}
                  </div>
                </th>
              );
            })}
            <th style={{ ...tableHeaderStyle, width: 44, padding: '10px 8px' }} />
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={displayColumns.length + 2} style={{ padding: 16, fontSize: 13, color: '#667085' }}>
                No results
              </td>
            </tr>
          ) : (
            items.map((a) => (
              <tr
                key={a.id}
                style={tableRowStyle}
                onClick={() => onRowClick?.(a.id)}
              >
                <td style={{ ...tableCellStyle, width: 42, padding: '10px 10px' }} onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedSet.has(a.id)}
                    onChange={(e) => {
                      const next = new Set(selectedIds);
                      if (e.target.checked) next.add(a.id);
                      else next.delete(a.id);
                      onSelectionChange?.([...next]);
                    }}
                    aria-label={`Select ${a.key}`}
                  />
                </td>
                {displayColumns.map((col) => {
                  let cell: React.ReactNode = <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
                  switch (col) {
                    case 'Workspace':
                      cell = a.workspace ? (
                        <div style={{ display: 'grid', lineHeight: 1.2 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#111827' }}>{a.workspace.slug}</span>
                          <span style={{ fontSize: 12, color: '#667085' }}>{a.workspace.name}</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#667085' }}>-</span>
                      );
                      break;
                    case 'Type':
                      cell = (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {renderIcon(a.activityType.icon, a.activityType.color)}
                          <span style={{ fontSize: 13, fontWeight: 500 }}>{a.activityType.name}</span>
                        </div>
                      );
                      break;
                    case 'Key':
                      cell = <span style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>{a.key}</span>;
                      break;
                    case 'Summary':
                      cell = <span style={{ fontSize: 13, color: '#344054' }}>{a.summary}</span>;
                      break;
                    case 'Reporter':
                      cell = <span style={{ fontSize: 12, color: '#344054' }}>{a.reporter.fullName || a.reporter.email}</span>;
                      break;
                    case 'Assignee':
                      cell = a.assignee ? (
                        <span style={{ fontSize: 12, color: '#344054' }}>{a.assignee.fullName || a.assignee.email}</span>
                      ) : (
                        <span style={{ fontSize: 12, color: '#667085' }}>Unassigned</span>
                      );
                      break;
                    case 'Status':
                      cell = <StatusLabel statusName={a.currentStatus.name} statusCategory={a.currentStatus.category} color={a.currentStatus.color} />;
                      break;
                    case 'Updated':
                    case 'Last activity':
                      cell = <span style={{ fontSize: 12, color: '#667085' }}>{formatDate(a.updatedAt)}</span>;
                      break;
                    case 'Created':
                      cell = (
                        <span style={{ fontSize: 12, color: '#667085' }}>
                          {a.createdAt ? formatDate(a.createdAt) : '-'}
                        </span>
                      );
                      break;
                    default: {
                      const optional = <ActivityOptionalColumnCell column={col} activity={a} />;
                      cell = optional ?? <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
                    }
                  }

                  return (
                    <td key={col} style={{ ...tableCellStyle, whiteSpace: 'nowrap' }}>
                      {cell}
                    </td>
                  );
                })}
                <td
                  style={{ ...tableCellStyle, width: 44, padding: '10px 8px', position: 'relative' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    const next = openMenuForId === a.id ? null : a.id;
                    setOpenMenuForId(next);
                    if (next) {
                      setMenuPos({ top: rect.bottom + 4, left: Math.max(8, rect.right - 180) });
                    } else {
                      setMenuPos(null);
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" style={kebabStyle} aria-label="Actions">
                      <MoreHorizontal size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      )}
    </div>
  );
}

const columnToSortKey: Record<string, string> = {
  Workspace: 'workspace',
  Type: 'type',
  Key: 'key',
  Summary: 'summary',
  Status: 'status',
  Assignee: 'assignee',
  Reporter: 'reporter',
  Priority: 'priority',
  Updated: 'updatedAt',
  'Last activity': 'updatedAt',
  Created: 'createdAt',
  'Due date': 'dueDate',
  'Start Date': 'startDate',
  Completed: 'completedAt',
  Resolved: 'completedAt',
};

const tableContainerStyle: React.CSSProperties = {
  width: '100%',
  overflowX: 'auto',
  overflowY: 'visible',
};

const tableStyle: React.CSSProperties = {
  width: 'max-content',
  minWidth: '100%',
  borderCollapse: 'separate',
  borderSpacing: 0,
};

const tableHeaderRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const tableHeaderStyle: React.CSSProperties = {
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 800,
  color: '#667085',
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  position: 'sticky',
  top: 0,
  background: '#F9FAFB',
  zIndex: 1,
};

const tableRowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
  cursor: 'pointer',
};

const tableCellStyle: React.CSSProperties = {
  padding: '10px 12px',
  borderBottom: '1px solid #EAECF0',
  verticalAlign: 'middle',
  background: 'var(--ng-surface-panel, #fff)',
};

const kebabStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 6,
  borderRadius: 8,
  cursor: 'pointer',
  color: '#667085',
};

const menuStubStyle: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  top: '100%',
  marginTop: 6,
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  padding: 4,
  fontSize: 13,
  color: '#344054',
  boxShadow: '0 12px 24px rgba(16,24,40,0.12)',
  zIndex: 5,
  minWidth: 120,
};

const menuItemBtnStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  textAlign: 'left',
  border: 'none',
  background: 'transparent',
  padding: '8px 10px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 13,
};

