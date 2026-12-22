import { activityHref } from '../../../shared/routing/readable-path';
import { useNavigate } from 'react-router-dom';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as LucideIcons from 'lucide-react';
import { Shapes } from 'lucide-react';
import { UserSelectorMenu, type UserSelectorOption } from '../../../shared/components/UserSelector';
import LetterFaceBadge from '../../../shared/avatar/LetterFaceBadge';
import UserFaceAvatar from '../../../shared/avatar/UserFaceAvatar';
import StatusSelector from '../../../shared/components/StatusSelector';
import StatusLabel from '../../../shared/components/StatusLabel';
import PriorityOptionSelector from '../../../shared/components/PriorityOptionSelector';
import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import FeedbackModal from '../../../shared/components/FeedbackModal';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import {
  fetchChildValidTransitions,
  mergeChildActivityRow,
  moveChildToStatus,
  patchChildAssignee,
  patchChildPriority,
  type ChildValidTransitions,
} from '../lib/patch-child-activity';
import CardSpentChip from './time/CardSpentChip';
import { useActivityPermissions } from '../../../shared/capabilities/ActivityPermissionsContext';

/** Above page sections (e.g. Status History) and table overflow clipping. */
const CHILD_TABLE_POPOVER_Z = 5000;

export type ChildTypeOption = {
  id: string;
  key: string;
  name: string;
  icon?: string | null;
  color?: string | null;
};

export type ChildRowActivity = {
  canonicalPath?: string;
  id: string;
  key: string;
  summary: string;
  activityType?: {
    id?: string;
    icon?: string | null;
    color?: string | null;
    name?: string;
    key?: string;
  };
  assignee?: { id: string; email?: string; fullName?: string | null; avatarFileId?: string | null } | null;
  currentStatus?: {
    id?: string;
    key?: string;
    name: string;
    color?: string | null;
    category?: string;
  } | null;
  priorityOption?: { id: string; name: string; color?: string | null } | null;
  spentMinutes?: number;
  spentDirectMinutes?: number;
  spentChildrenMinutes?: number;
  activeSessionStartedAt?: string | null;
};

type PriorityOption = { id: string; label: string; color?: string | null };

type ActiveMenu = 'type' | 'assignee' | 'status' | 'priority' | null;

type Props = {
  child: ChildRowActivity;
  workspaceId: string;
  selectorUsers: UserSelectorOption[];
  priorityOptions: PriorityOption[];
  workspaceStatuses: Array<{ id: string; name: string; color?: string; category?: string }>;
  onChildUpdated: (childId: string, next: ChildRowActivity) => void;
  nowMs?: number;
  /** Panel: hide priority, compact assignee (icon only). */
  surface?: 'page' | 'panel';
  /** Allowed sibling types for type-icon change. */
  typeOptions?: ChildTypeOption[];
  /** Different workflow → parent opens Move modal with workspace + target type preselected. */
  onRequestMoveForTypeChange?: (childId: string, preferredActivityTypeId: string) => void;
  /** When set, open child in-panel instead of full page (NGDEV-462). */
  onOpenChild?: (child: ChildRowActivity) => void;
};

function ChildTablePopover({
  open,
  anchorRef,
  onClose,
  children,
  minWidth = 260,
}: {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
  minWidth?: number;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    setPos({ top: rect.bottom + 4, left: rect.left });
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        zIndex: CHILD_TABLE_POPOVER_Z,
        minWidth,
      }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </div>,
    document.body,
  );
}

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
}

export default function ChildActivityTableRow({
  child,
  workspaceId,
  selectorUsers,
  priorityOptions,
  workspaceStatuses,
  onChildUpdated,
  nowMs,
  surface = 'page',
  typeOptions = [],
  onRequestMoveForTypeChange,
  onOpenChild,
}: Props) {
  const perms = useActivityPermissions();
  const compact = surface === 'panel';
  const showPriority = surface === 'page';
  const [saving, setSaving] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusTransitions, setStatusTransitions] = useState<ChildValidTransitions | null>(null);
  const [feedback, setFeedback] = useState<{ title: string; message: string } | null>(null);

  const navigate = useNavigate();
  const typeAnchorRef = useRef<HTMLButtonElement>(null);
  const assigneeAnchorRef = useRef<HTMLButtonElement>(null);
  const statusAnchorRef = useRef<HTMLButtonElement>(null);
  const priorityAnchorRef = useRef<HTMLButtonElement>(null);

  const IconComponent = child.activityType?.icon ? (LucideIcons as any)[child.activityType.icon] : null;
  const assigneeId = child.assignee?.id ?? null;
  const currentTypeId = child.activityType?.id || '';
  const canChangeType = typeOptions.length > 1 || (typeOptions.length === 1 && typeOptions[0].id !== currentTypeId);

  const navigateToChild = () => {
    if (onOpenChild) {
      onOpenChild(child);
      return;
    }
    if (workspaceId && child.key) {
      navigate(activityHref(workspaceId, child.id, child.canonicalPath));
    }
  };

  const showError = (message: string) => {
    setFeedback({ title: 'Could not update child', message });
  };

  const runSave = async (fn: () => Promise<any>) => {
    setSaving(true);
    try {
      const updated = await fn();
      onChildUpdated(child.id, mergeChildActivityRow(child, updated));
    } catch (err: any) {
      const msg = String(err?.message || 'Update failed');
      if (/cancelled/i.test(msg)) return;
      showError(msg);
    } finally {
      setSaving(false);
    }
  };

  const ensureStatusTransitions = async (): Promise<boolean> => {
    if (statusTransitions) return true;
    setStatusLoading(true);
    try {
      const token = localStorage.getItem('token');
      const data = await fetchChildValidTransitions(child.id, token);
      setStatusTransitions(data);
      return true;
    } catch (err: any) {
      showError(err?.message || 'Failed to load status options');
      return false;
    } finally {
      setStatusLoading(false);
    }
  };

  const openStatusMenu = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeMenu === 'status') {
      setActiveMenu(null);
      return;
    }
    setActiveMenu('status');
    await ensureStatusTransitions();
  };

  const applyTypeChange = async (targetTypeId: string, targetTypeName?: string) => {
    if (!targetTypeId || targetTypeId === currentTypeId) return;
    setActiveMenu(null);
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const base = apiBase();
      const previewRes = await fetch(
        `${base}/api/activities/${child.id}/type-change-preview?targetActivityTypeId=${encodeURIComponent(targetTypeId)}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : undefined },
      );
      if (!previewRes.ok) {
        const err = await previewRes.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || 'Failed to preview type change');
      }
      const preview = (await previewRes.json()) as {
        sameFlow?: boolean;
        requiresStatusPick?: boolean;
      };
      if (preview.sameFlow || !preview.requiresStatusPick) {
        const res = await fetch(`${base}/api/activities/${child.id}`, {
          method: 'PATCH',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ activityTypeId: targetTypeId }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error((err as { error?: string }).error || 'Failed to change type');
        }
        const updated = await res.json().catch(() => ({}));
        const picked = typeOptions.find((t) => t.id === targetTypeId);
        onChildUpdated(
          child.id,
          mergeChildActivityRow(child, {
            ...updated,
            activityType: updated.activityType || picked || { id: targetTypeId, name: targetTypeName },
          }),
        );
        return;
      }
      onRequestMoveForTypeChange?.(child.id, targetTypeId);
    } catch (err: any) {
      showError(err?.message || 'Failed to change type');
    } finally {
      setSaving(false);
    }
  };

  const allStatuses =
    workspaceStatuses.length > 0
      ? workspaceStatuses
      : child.currentStatus?.id
        ? [
            {
              id: child.currentStatus.id,
              name: child.currentStatus.name,
              color: child.currentStatus.color ?? undefined,
              category: child.currentStatus.category,
            },
          ]
        : [];

  const validNext = statusTransitions?.validStatuses ?? [];
  const explicitTransitionCount = statusTransitions?.explicitTransitionCount;
  const rowElevated = activeMenu !== null;

  return (
    <>
      <FeedbackModal
        open={Boolean(feedback)}
        variant="error"
        title={feedback?.title ?? ''}
        message={feedback?.message ?? ''}
        onClose={() => setFeedback(null)}
      />

      <ChildTablePopover
        open={activeMenu === 'type' && typeOptions.length > 0}
        anchorRef={typeAnchorRef}
        onClose={() => setActiveMenu(null)}
        minWidth={220}
      >
        <div style={menuPanelStyle}>
          {typeOptions.map((t) => {
            const TypeIcon = getLucideIconByName(t.icon) || Shapes;
            const selected = t.id === currentTypeId;
            return (
              <button
                key={t.id}
                type="button"
                disabled={saving || selected}
                title={t.name}
                onClick={() => void applyTypeChange(t.id, t.name)}
                style={{
                  ...typeItemStyle,
                  ...(selected ? { background: '#F9FAFB' } : null),
                }}
              >
                <TypeIcon size={16} style={{ color: t.color || '#667085', flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{t.name}</span>
              </button>
            );
          })}
        </div>
      </ChildTablePopover>

      <ChildTablePopover
        open={activeMenu === 'assignee'}
        anchorRef={assigneeAnchorRef}
        onClose={() => setActiveMenu(null)}
      >
        <UserSelectorMenu
          users={selectorUsers}
          value={assigneeId}
          allowClear
          disabled={saving}
          onChange={(v) => {
            setActiveMenu(null);
            const nextId = typeof v === 'string' ? v : null;
            void runSave(() => patchChildAssignee(child.id, nextId, localStorage.getItem('token')));
          }}
          onRequestClose={() => setActiveMenu(null)}
          style={{
            position: 'relative',
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
          }}
        />
      </ChildTablePopover>

      <ChildTablePopover
        open={activeMenu === 'status' && Boolean(statusTransitions) && Boolean(child.currentStatus?.id)}
        anchorRef={statusAnchorRef}
        onClose={() => setActiveMenu(null)}
        minWidth={280}
      >
        <div style={menuPanelStyle}>
          <StatusSelector
            currentStatusId={child.currentStatus!.id!}
            allStatuses={allStatuses}
            validNextStatuses={validNext}
            explicitTransitionCount={explicitTransitionCount}
            disabled={saving || allStatuses.length <= 1}
            onChange={(statusId) => {
              setActiveMenu(null);
              if (statusId === child.currentStatus?.id) return;
              const next = allStatuses.find((s) => s.id === statusId);
              void runSave(() =>
                moveChildToStatus(child.id, statusId, localStorage.getItem('token'), {
                  activityKey: child.key,
                  activityName: child.summary,
                  category: next?.category,
                }),
              );
            }}
          />
        </div>
      </ChildTablePopover>

      {showPriority ? (
        <ChildTablePopover
          open={activeMenu === 'priority' && priorityOptions.length > 0}
          anchorRef={priorityAnchorRef}
          onClose={() => setActiveMenu(null)}
          minWidth={220}
        >
          <div style={menuPanelStyle}>
            <PriorityOptionSelector
              value={child.priorityOption?.id ?? null}
              options={priorityOptions}
              disabled={saving}
              placeholder="Select priority"
              onChange={(optionId) => {
                setActiveMenu(null);
                void runSave(() => patchChildPriority(child.id, optionId || null, localStorage.getItem('token')));
              }}
            />
          </div>
        </ChildTablePopover>
      ) : null}

      <tr
        style={{
          borderBottom: '1px solid #EAECF0',
          cursor: 'pointer',
          position: rowElevated ? 'relative' : undefined,
          zIndex: rowElevated ? CHILD_TABLE_POPOVER_Z - 1 : undefined,
        }}
        onClick={navigateToChild}
      >
        <td style={{ ...childTdStyle, ...typeCellStyle }} onClick={(e) => e.stopPropagation()}>
          {canChangeType && perms.canEdit ? (
            <button
              ref={typeAnchorRef}
              type="button"
              title={child.activityType?.name || 'Change type'}
              disabled={saving || !perms.canEdit}
              onClick={(e) => {
                e.stopPropagation();
                setActiveMenu((m) => (m === 'type' ? null : 'type'));
              }}
              style={inlineTriggerStyle}
            >
              {IconComponent ? (
                <IconComponent size={16} style={{ color: child.activityType?.color || '#667085' }} />
              ) : (
                <Shapes size={16} style={{ color: '#667085' }} />
              )}
            </button>
          ) : IconComponent ? (
            <span title={child.activityType?.name || undefined}>
              <IconComponent size={16} style={{ color: child.activityType?.color || '#667085' }} />
            </span>
          ) : null}
        </td>
        <td style={{ ...childTdStyle, fontWeight: 600, color: '#111827', whiteSpace: 'nowrap' }}>{child.key}</td>
        <td style={childTdStyle}>{child.summary}</td>
        <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', alignItems: 'center', gap: compact ? 0 : 8 }}>
            <button
              ref={assigneeAnchorRef}
              type="button"
              title={child.assignee?.fullName || child.assignee?.email || 'Change assignee'}
              disabled={saving || !perms.canAssign}
              onClick={(e) => {
                e.stopPropagation();
                if (!perms.canAssign) return;
                setActiveMenu((m) => (m === 'assignee' ? null : 'assignee'));
              }}
              style={inlineTriggerStyle}
            >
              {assigneeId ? (
                <UserFaceAvatar
                  userId={assigneeId}
                  avatarFileId={child.assignee?.avatarFileId}
                  fullName={child.assignee?.fullName}
                  size={24}
                />
              ) : (
                <LetterFaceBadge letter="U" size={24} />
              )}
            </button>
            {!compact ? (
              <span style={{ fontSize: 12, color: '#344054' }}>
                {child.assignee?.fullName || child.assignee?.email || 'Unassigned'}
              </span>
            ) : null}
          </div>
        </td>
        <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
          {child.currentStatus ? (
            <button
              ref={statusAnchorRef}
              type="button"
              title="Change status"
              disabled={saving || statusLoading || !perms.canTransition}
              onClick={(e) => {
                e.stopPropagation();
                if (!perms.canTransition) return;
                openStatusMenu(e);
              }}
              style={inlineTriggerStyle}
            >
              {statusLoading && activeMenu === 'status' ? (
                <span style={{ fontSize: 12, color: '#667085' }}>…</span>
              ) : (
                <StatusLabel
                  statusName={child.currentStatus.name}
                  statusCategory={child.currentStatus.category}
                  color={child.currentStatus.color}
                />
              )}
            </button>
          ) : (
            '—'
          )}
        </td>
        <td style={childTdStyle}>
          <CardSpentChip
            spentMinutes={
              typeof child.spentMinutes === 'number'
                ? child.spentMinutes
                : (child.spentDirectMinutes || 0) + (child.spentChildrenMinutes || 0)
            }
            statusCategory={child.currentStatus?.category}
            activeSessionStartedAt={child.activeSessionStartedAt ?? null}
            nowMs={nowMs}
            directMinutes={child.spentDirectMinutes}
            childrenMinutes={child.spentChildrenMinutes}
          />
        </td>
        {showPriority ? (
          <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
            {priorityOptions.length > 0 ? (
              <button
                ref={priorityAnchorRef}
                type="button"
                title={child.priorityOption?.name || 'Set priority'}
                disabled={saving || !perms.canEdit}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!perms.canEdit) return;
                  setActiveMenu((m) => (m === 'priority' ? null : 'priority'));
                }}
                style={inlineTriggerStyle}
              >
                {child.priorityOption ? (
                  <PriorityOptionLabel
                    color={child.priorityOption.color}
                    title={child.priorityOption.name}
                    swatchOnly
                    size={16}
                  />
                ) : (
                  <span style={{ fontSize: 12, color: '#98A2B3' }}>—</span>
                )}
              </button>
            ) : child.priorityOption ? (
              <PriorityOptionLabel
                color={child.priorityOption.color}
                title={child.priorityOption.name}
                swatchOnly
                size={16}
              />
            ) : (
              '—'
            )}
          </td>
        ) : null}
      </tr>
    </>
  );
}

const childTdStyle: CSSProperties = {
  padding: '10px 12px',
  fontSize: 13,
  color: '#344054',
  verticalAlign: 'middle',
};

const typeCellStyle: CSSProperties = {
  width: 1,
  whiteSpace: 'nowrap',
  paddingLeft: 12,
  paddingRight: 8,
};

const inlineTriggerStyle: CSSProperties = {
  border: 'none',
  padding: 0,
  background: 'transparent',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  verticalAlign: 'middle',
};

const menuPanelStyle: CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
  padding: 8,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

const typeItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  border: 'none',
  background: 'transparent',
  padding: '8px 10px',
  borderRadius: 8,
  cursor: 'pointer',
  textAlign: 'left',
};
