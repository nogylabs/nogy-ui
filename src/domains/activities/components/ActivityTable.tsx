import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, MoreHorizontal, GripVertical } from 'lucide-react';
import StatusLabel from '../../../shared/components/StatusLabel';
import LucideGlyph from '../../../shared/components/LucideGlyph';
import UserBadge from '../../../shared/components/UserBadge';
import ActivityOptionalColumnCell from './ActivityOptionalColumnCell';
import ActivityRowKebabMenu from './ActivityRowKebabMenu';
import type { ActivityOptionalColumnFields } from '../lib/activityTableColumns';
import { activityTableMinWidth } from '../lib/activityTableLayout';

type Activity = ActivityOptionalColumnFields & {
  id: string;
  key: string;
  summary: string;
  rank?: string | null;
  parentId?: string | null;
  workspace?: {
    id: string;
    slug: string;
    name: string;
  };
  /** Hierarchy rendering helpers (computed in ActivityList) */
  treeDepth?: number;
  treeHasChildren?: boolean;
  treeExpanded?: boolean;
  activityTypeLevel?: number | null;
  activityType: {
    key: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    key: string;
    name: string;
    color?: string;
    category: string;
  };
  reporter: {
    id: string;
    email: string;
    fullName?: string;
    avatarFileId?: string | null;
  };
  assignee?: {
    id: string;
    email: string;
    fullName?: string;
    avatarFileId?: string | null;
  } | null;
  updatedAt: string;
};

type ActivityTableProps = {
  activities: Activity[];
  displayColumns: string[];
  enableDragAndDrop?: boolean;
  highlightedActivityId: string | null;
  /** Row opened in split detail panel (visual ring) */
  selectedActivityId?: string | null;
  selectedActivities: Set<string>;
  draggedActivityId: string | null;
  /** NG-095 IMP-095-1: optional header state when selection uses DB subtree closures */
  selectAllChecked?: boolean;
  selectAllIndeterminate?: boolean;
  onSelectAll: (checked: boolean) => void;
  /** Second arg: row has children in hierarchy — parent checkbox drives subtree (server). */
  onToggleSelection: (activityId: string, hasChildren?: boolean) => void;
  onDragStart: (e: React.DragEvent, activityId: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, targetActivityId: string) => void;
  onActivityClick: (activityId: string) => void;
  onExpandClick: (activityId: string) => void;
  onMoveClick?: (activityId: string) => void;
  onCloneClick?: (activityId: string) => void;
  onArchiveClick?: (activityId: string) => void;
  onToggleTreeExpand?: (activityId: string) => void;
  dropIndicator?: { targetId: string; mode: 'before' | 'after' | 'inside' } | null;
  onSetDropIndicator?: (value: { targetId: string; mode: 'before' | 'after' | 'inside' } | null) => void;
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

export default function ActivityTable({
  activities,
  displayColumns,
  enableDragAndDrop = true,
  highlightedActivityId,
  selectedActivityId = null,
  selectedActivities,
  draggedActivityId,
  selectAllChecked,
  selectAllIndeterminate,
  onSelectAll,
  onToggleSelection,
  onDragStart,
  onDragOver,
  onDrop,
  onActivityClick,
  onExpandClick,
  onMoveClick,
  onCloneClick,
  onArchiveClick,
  onToggleTreeExpand,
  dropIndicator,
  onSetDropIndicator,
}: ActivityTableProps) {
  const [openMenuForId, setOpenMenuForId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!openMenuForId) return;
    const onDocMouseDown = () => setOpenMenuForId(null);
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [openMenuForId]);

  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);
  const highlightScrollDoneRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!highlightedActivityId) {
      highlightScrollDoneRef.current = null;
      return;
    }
    if (highlightScrollDoneRef.current === highlightedActivityId) return;
    const el = document.querySelector(`[data-activity-row-id="${highlightedActivityId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      highlightScrollDoneRef.current = highlightedActivityId;
    }
  }, [highlightedActivityId, activities]);

  const derivedHeaderChecked =
    selectAllChecked !== undefined
      ? selectAllChecked
      : selectedActivities.size === activities.length && activities.length > 0;
  const derivedHeaderIndeterminate = selectAllIndeterminate ?? false;

  useEffect(() => {
    const el = headerCheckboxRef.current;
    if (!el) return;
    el.indeterminate = derivedHeaderIndeterminate && !derivedHeaderChecked;
  }, [derivedHeaderChecked, derivedHeaderIndeterminate, activities.length, selectedActivities]);

  const portalMenu = (
    <ActivityRowKebabMenu
      open={!!openMenuForId}
      position={menuPos}
      onClose={() => {
        setOpenMenuForId(null);
        setMenuPos(null);
      }}
      onMove={onMoveClick && openMenuForId ? () => onMoveClick(openMenuForId) : undefined}
      onClone={onCloneClick && openMenuForId ? () => onCloneClick(openMenuForId) : undefined}
      onArchive={onArchiveClick && openMenuForId ? () => onArchiveClick(openMenuForId) : undefined}
    />
  );

  const tableMinWidth = useMemo(() => activityTableMinWidth(displayColumns.length + 1), [displayColumns.length]);

  return (
    <div style={tableContainerStyle}>
      <table style={{ ...tableStyle, minWidth: tableMinWidth }}>
        <thead>
          <tr style={tableHeaderRowStyle}>
            {enableDragAndDrop ? <th style={{ ...tableHeaderStyle, width: 24, padding: '10px 8px' }}></th> : null}
            <th style={{ ...tableHeaderStyle, width: 40, padding: '10px 8px' }}>
              <input
                ref={headerCheckboxRef}
                type="checkbox"
                checked={derivedHeaderChecked}
                onChange={(e) => onSelectAll(e.target.checked)}
                style={{ cursor: 'pointer' }}
              />
            </th>
            {displayColumns.map((col) => (
              <th key={col} style={{ ...tableHeaderStyle, whiteSpace: 'nowrap', minWidth: 96 }}>{col}</th>
            ))}
            <th style={{ ...tableHeaderStyle, width: 44, padding: '10px 8px' }}></th>
          </tr>
        </thead>
        <tbody>
          {activities.map((activity) => {
            const isHighlighted = highlightedActivityId === activity.id;
            const isSelected = selectedActivities.has(activity.id);
            const isDragging = draggedActivityId === activity.id;
            const isDetailOpen = selectedActivityId === activity.id;

            const rowBackground = isDragging
              ? '#FFFFFF'
              : isHighlighted
                ? '#FEF3C7'
                : isSelected
                  ? '#EFF6FF'
                  : '#FFFFFF';

            return (
              <tr 
                key={activity.id}
                data-activity-row-id={activity.id}
                draggable={enableDragAndDrop}
                onDragStart={enableDragAndDrop ? (e) => onDragStart(e, activity.id) : undefined}
                onDragOver={
                  enableDragAndDrop
                    ? (e) => {
                        onDragOver(e);
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const y = e.clientY - rect.top;
                        const ratio = rect.height ? y / rect.height : 0.5;
                        const nextMode: 'before' | 'after' | 'inside' =
                          ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';
                        onSetDropIndicator?.({ targetId: activity.id, mode: nextMode });
                      }
                    : undefined
                }
                onDrop={enableDragAndDrop ? (e) => onDrop(e, activity.id) : undefined}
                style={{
                  ...tableRowStyle,
                  background: rowBackground,
                  opacity: isDragging ? 0.5 : 1,
                  ...(isHighlighted && !isDragging ? { transition: 'background 0.3s ease-out' } : {}),
                  ...(isDetailOpen
                    ? {
                        outline: '2px solid #111827',
                        outlineOffset: '-2px',
                      }
                    : {}),
                  ...(enableDragAndDrop && dropIndicator?.targetId === activity.id && dropIndicator.mode === 'before'
                    ? { borderTop: '2px solid #111827' }
                    : {}),
                  ...(enableDragAndDrop && dropIndicator?.targetId === activity.id && dropIndicator.mode === 'after'
                    ? { borderBottom: '2px solid #111827' }
                    : {}),
                  ...(enableDragAndDrop && dropIndicator?.targetId === activity.id && dropIndicator.mode === 'inside'
                    ? { boxShadow: 'inset 0 0 0 2px rgba(17,24,39,0.35)' }
                    : {}),
                  cursor: 'pointer',
                }}
              >
                {enableDragAndDrop ? (
                  <td
                    style={{ ...tableCellStyle, width: 24, padding: '10px 8px', cursor: 'grab' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <GripVertical size={16} style={{ color: '#D0D5DD' }} />
                  </td>
                ) : null}
                <td 
                  style={{ ...tableCellStyle, width: 40, padding: '10px 8px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelection(activity.id, !!activity.treeHasChildren);
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelection(activity.id, !!activity.treeHasChildren)}
                    style={{ cursor: 'pointer' }}
                  />
                </td>
                {displayColumns.map((col) => {
                  let cellContent: React.ReactNode = null;
                  
                  switch (col) {
                    case 'Workspace':
                      cellContent = activity.workspace ? (
                        <div style={{ display: 'grid', lineHeight: 1.2 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#111827' }}>{activity.workspace.slug}</span>
                          <span style={{ fontSize: 12, color: '#667085' }}>{activity.workspace.name}</span>
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: '#667085' }}>-</span>
                      );
                      break;
                    case 'Type':
                      cellContent = (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <LucideGlyph name={activity.activityType.icon} size={16} color={activity.activityType.color} />
                          <span style={{ fontSize: 13, fontWeight: 500 }}>
                            {activity.activityType.name}
                          </span>
                        </div>
                      );
                      break;
                    case 'Key':
                      if (activity.treeDepth !== undefined) {
                        const indent = Math.max(0, activity.treeDepth) * 20;
                        const hasChildren = Boolean(activity.treeHasChildren);
                        const isExpanded = Boolean(activity.treeExpanded);
                        cellContent = (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: indent }}>
                            {hasChildren ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleTreeExpand?.(activity.id);
                                }}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  padding: 2,
                                  borderRadius: 6,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                                title={isExpanded ? 'Collapse' : 'Expand'}
                              >
                                {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              </button>
                            ) : (
                              <div style={{ width: 20 }} />
                            )}
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>
                              {activity.key}
                            </span>
                          </div>
                        );
                        break;
                      }
                      cellContent = (
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>
                          {activity.key}
                        </span>
                      );
                      break;
                    case 'Summary':
                      cellContent = (
                        <span style={{ fontSize: 13, color: '#344054' }}>
                          {activity.summary}
                        </span>
                      );
                      break;
                    case 'Reporter':
                      cellContent = (
                        <UserBadge
                          email={activity.reporter.email}
                          fullName={activity.reporter.fullName}
                          userId={activity.reporter.id}
                          avatarFileId={activity.reporter.avatarFileId}
                          size={24}
                          textSize={12}
                        />
                      );
                      break;
                    case 'Assignee':
                      cellContent = activity.assignee ? (
                        <UserBadge
                          email={activity.assignee.email}
                          fullName={activity.assignee.fullName}
                          userId={activity.assignee.id}
                          avatarFileId={activity.assignee.avatarFileId}
                          size={24}
                          textSize={12}
                        />
                      ) : (
                        <span style={{ fontSize: 12, color: '#667085' }}>Unassigned</span>
                      );
                      break;
                    case 'Status':
                      cellContent = (
                        <StatusLabel
                          statusName={activity.currentStatus.name}
                          statusCategory={activity.currentStatus.category}
                          color={activity.currentStatus.color}
                        />
                      );
                      break;
                    case 'Updated':
                    case 'Last activity':
                      cellContent = (
                        <span style={{ fontSize: 12, color: '#667085' }}>
                          {formatDate(activity.updatedAt)}
                        </span>
                      );
                      break;
                    case 'Created':
                      cellContent = (
                        <span style={{ fontSize: 12, color: '#667085' }}>
                          {formatDate((activity as { createdAt?: string }).createdAt || activity.updatedAt)}
                        </span>
                      );
                      break;
                    default: {
                      const optional = <ActivityOptionalColumnCell column={col} activity={activity} />;
                      cellContent = optional ?? <span style={{ fontSize: 12, color: '#667085' }}>-</span>;
                    }
                  }
                  
                  return (
                    <td 
                      key={col} 
                      style={{ ...tableCellStyle, whiteSpace: 'nowrap' }}
                      onClick={() => onActivityClick(activity.id)}
                    >
                      {cellContent}
                    </td>
                  );
                })}
                <td 
                  style={{ ...tableCellStyle, width: 40, padding: '10px 8px' }}
                  onClick={(e) => {
                    e.stopPropagation();
                  }}
                >
                  <div style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const next = openMenuForId === activity.id ? null : activity.id;
                        setOpenMenuForId(next);
                        if (next) {
                          const rect = (e.currentTarget as HTMLButtonElement).getBoundingClientRect();
                          const menuWidth = 180;
                          const left = Math.max(8, rect.right - menuWidth);
                          const top = rect.bottom + 6;
                          setMenuPos({ top, left });
                        } else {
                          setMenuPos(null);
                        }
                      }}
                      style={actionsButtonStyle}
                      aria-label="Row actions"
                    >
                      <MoreHorizontal size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {portalMenu}
    </div>
  );
}

const tableContainerStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 8, overflowX: 'auto', overflowY: 'visible', width: '100%' };
const tableStyle: React.CSSProperties = { width: 'max-content', minWidth: '100%', borderCollapse: 'collapse' };
const tableHeaderRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const tableHeaderStyle: React.CSSProperties = { padding: '10px 12px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase' };
const tableRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0', cursor: 'pointer' };
const tableCellStyle: React.CSSProperties = { padding: '10px 12px' };
const statusBadgeStyle: React.CSSProperties = { display: 'inline-block', padding: '4px 10px', borderRadius: 12, fontSize: 12, fontWeight: 500 };

const actionsButtonStyle: React.CSSProperties = {
  border: '1px solid transparent',
  background: 'transparent',
  borderRadius: 8,
  padding: 6,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const menuStyle: React.CSSProperties = {
  // positioned in portal (fixed)
  minWidth: 180,
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 12px 30px rgba(16,24,40,0.12)',
  overflow: 'hidden',
  zIndex: 50,
};

const menuItemStyle: React.CSSProperties = {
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
