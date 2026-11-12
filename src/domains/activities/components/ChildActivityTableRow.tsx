import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as LucideIcons from 'lucide-react';
import { UserSelectorMenu, type UserSelectorOption } from '../../../shared/components/UserSelector';
import { resolveUserAvatarSrc } from '../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../shared/avatar/useUserAvatarObjectUrl';
import StatusSelector from '../../../shared/components/StatusSelector';
import StatusLabel from '../../../shared/components/StatusLabel';
import PriorityOptionSelector from '../../../shared/components/PriorityOptionSelector';
import PriorityOptionLabel from '../../../shared/components/PriorityOptionLabel';
import FeedbackModal from '../../../shared/components/FeedbackModal';
import {
  fetchChildValidTransitions,
  mergeChildActivityRow,
  moveChildToStatus,
  patchChildAssignee,
  patchChildPriority,
  type ChildValidTransitions,
} from '../lib/patch-child-activity';

/** Above page sections (e.g. Status History) and table overflow clipping. */
const CHILD_TABLE_POPOVER_Z = 5000;

export type ChildRowActivity = {
  id: string;
  key: string;
  summary: string;
  activityType?: { icon?: string | null; color?: string | null; name?: string };
  assignee?: { id: string; email?: string; fullName?: string | null; avatarFileId?: string | null } | null;
  currentStatus?: {
    id?: string;
    key?: string;
    name: string;
    color?: string | null;
    category?: string;
  } | null;
  priorityOption?: { id: string; name: string; color?: string | null } | null;
};

type PriorityOption = { id: string; label: string; color?: string | null };

type ActiveMenu = 'assignee' | 'status' | 'priority' | null;

type Props = {
  child: ChildRowActivity;
  workspaceId: string;
  selectorUsers: UserSelectorOption[];
  priorityOptions: PriorityOption[];
  workspaceStatuses: Array<{ id: string; name: string; color?: string; category?: string }>;
  onChildUpdated: (childId: string, next: ChildRowActivity) => void;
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

export default function ChildActivityTableRow({
  child,
  workspaceId,
  selectorUsers,
  priorityOptions,
  workspaceStatuses,
  onChildUpdated,
}: Props) {
  const [saving, setSaving] = useState(false);
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusTransitions, setStatusTransitions] = useState<ChildValidTransitions | null>(null);
  const [feedback, setFeedback] = useState<{ title: string; message: string } | null>(null);

  const assigneeAnchorRef = useRef<HTMLButtonElement>(null);
  const statusAnchorRef = useRef<HTMLButtonElement>(null);
  const priorityAnchorRef = useRef<HTMLButtonElement>(null);

  const IconComponent = child.activityType?.icon ? (LucideIcons as any)[child.activityType.icon] : null;
  const assigneeId = child.assignee?.id ?? null;
  const assigneeBlob = useUserAvatarObjectUrl(assigneeId ?? '', child.assignee?.avatarFileId ?? undefined);
  const assigneeSrc = assigneeId
    ? resolveUserAvatarSrc(
        { userId: assigneeId, avatarFileId: child.assignee?.avatarFileId ?? undefined },
        assigneeBlob,
      )
    : null;
  const initials = (child.assignee?.fullName || child.assignee?.email || 'U').charAt(0).toUpperCase();

  const navigateToChild = () => {
    if (workspaceId && child.key) {
      window.location.href = `/workspaces/${workspaceId}/activities/${child.key}`;
    }
  };

  const showError = (message: string) => {
    setFeedback({ title: 'Could not update child', message });
  };

  const runSave = async (fn: () => Promise<any>) => {
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const updated = await fn();
      onChildUpdated(child.id, mergeChildActivityRow(child, updated));
    } catch (err: any) {
      showError(err?.message || 'Update failed');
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
        <div
          style={{
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
            padding: 8,
          }}
        >
          <StatusSelector
            currentStatusId={child.currentStatus!.id!}
            allStatuses={allStatuses}
            validNextStatuses={validNext}
            explicitTransitionCount={explicitTransitionCount}
            disabled={saving || allStatuses.length <= 1}
            onChange={(statusId) => {
              setActiveMenu(null);
              if (statusId === child.currentStatus?.id) return;
              void runSave(() => moveChildToStatus(child.id, statusId, localStorage.getItem('token')));
            }}
          />
        </div>
      </ChildTablePopover>

      <ChildTablePopover
        open={activeMenu === 'priority' && priorityOptions.length > 0}
        anchorRef={priorityAnchorRef}
        onClose={() => setActiveMenu(null)}
        minWidth={220}
      >
        <div
          style={{
            background: 'var(--ng-surface-panel, #fff)',
            border: '1px solid #EAECF0',
            borderRadius: 10,
            boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
            padding: 8,
          }}
        >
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

      <tr
        style={{
          borderBottom: '1px solid #EAECF0',
          cursor: 'pointer',
          position: rowElevated ? 'relative' : undefined,
          zIndex: rowElevated ? CHILD_TABLE_POPOVER_Z - 1 : undefined,
        }}
        onClick={navigateToChild}
      >
        <td style={childTdStyle}>
          {IconComponent ? (
            <IconComponent size={16} style={{ color: child.activityType?.color || '#667085' }} />
          ) : null}
        </td>
        <td style={{ ...childTdStyle, fontWeight: 600, color: '#111827', whiteSpace: 'nowrap' }}>{child.key}</td>
        <td style={childTdStyle}>{child.summary}</td>
        <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              ref={assigneeAnchorRef}
              type="button"
              title="Change assignee"
              disabled={saving}
              onClick={(e) => {
                e.stopPropagation();
                setActiveMenu((m) => (m === 'assignee' ? null : 'assignee'));
              }}
              style={inlineTriggerStyle}
            >
              {assigneeSrc ? (
                <img src={assigneeSrc} alt="" width={24} height={24} style={avatarImgStyle} />
              ) : (
                <span style={avatarFallbackStyle}>{initials}</span>
              )}
            </button>
            <span style={{ fontSize: 12, color: '#344054' }}>
              {child.assignee?.fullName || child.assignee?.email || 'Unassigned'}
            </span>
          </div>
        </td>
        <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
          {child.currentStatus ? (
            <button
              ref={statusAnchorRef}
              type="button"
              title="Change status"
              disabled={saving || statusLoading}
              onClick={openStatusMenu}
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
        <td style={childTdStyle} onClick={(e) => e.stopPropagation()}>
          {priorityOptions.length > 0 ? (
            <button
              ref={priorityAnchorRef}
              type="button"
              title={child.priorityOption?.name || 'Set priority'}
              disabled={saving}
              onClick={(e) => {
                e.stopPropagation();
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

const inlineTriggerStyle: CSSProperties = {
  border: 'none',
  padding: 0,
  background: 'transparent',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  verticalAlign: 'middle',
};

const avatarImgStyle: CSSProperties = {
  borderRadius: '50%',
  objectFit: 'cover',
  display: 'block',
};

const avatarFallbackStyle: CSSProperties = {
  width: 24,
  height: 24,
  borderRadius: '50%',
  background: '#F2F4F7',
  color: '#667085',
  fontSize: 11,
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
