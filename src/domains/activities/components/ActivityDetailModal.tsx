import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Maximize2, X } from 'lucide-react';
import { NgLoading } from '../../../shared/loading';
import LazyWorkflowModal from '../../activity-flows/components/LazyWorkflowModal';
import ActivityDetailExperience from './ActivityDetailExperience';
import ArchivedActivityAccessDenied from './ArchivedActivityAccessDenied';
import ActivityDetailHeaderOverflowMenu from './ActivityDetailHeaderOverflowMenu';
import { fetchActivityPickerUsers } from '../../../shared/lib/activityUserOptions';
import { useActivityTypeChange } from '../hooks/useActivityTypeChange';
import ActivityChangeTypeStatusModal from './ActivityChangeTypeStatusModal';
import { emitActivityUpdated } from '../lib/activity-updated-bridge';
import { mergeActivityFieldValue, mergeNativePlanningDate } from '../lib/merge-activity-field-value';
import { patchActivitySprintField } from '../lib/patch-activity-sprint-field';
import type { ActivityNavTarget } from '../lib/activity-nav-target';
import { activityFullPagePath } from '../lib/activity-nav-target';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { ActivityPermissionsProvider } from '../../../shared/capabilities/ActivityPermissionsContext';
import { deriveActivityPermissions } from '../../../shared/capabilities/activity-permissions';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';
import { isPermissionDenied, showPermissionDeniedToast } from '../../../shared/capabilities/permission-denied';

export type ActivityDetailPresentation = 'modal' | 'panel';

interface ActivityDetailModalProps {
  activityId: string;
  onClose: () => void;
  onExpand?: (id: string, canonicalPath?: string) => void;
  onOpenRelatedActivity?: (target: ActivityNavTarget) => void;
  /** When set, activity GET includes sprint membership on this board (SPRINT field display). */
  conversation?: React.ReactNode;
  boardId?: string;
  /** `panel` = embedded right rail (no overlay); default full-screen modal */
  presentation?: ActivityDetailPresentation;
}

interface ActivityDetails {
  canonicalPath?: string;
  id: string;
  key: string;
  workspaceId?: string;
  activityTypeLevel?: number | null;
  summary: string;
  description: string | null;
  activityType: {
    id: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    id: string;
    name: string;
    color?: string;
    category: string;
  };
  flow: {
    id: string;
    name: string;
    currentVersion: number;
    nodes?: any[];
    transitions?: any[];
  } | null;
  fields: Array<{
    fieldId: string;
    fieldName: string;
    fieldKey: string;
    value: any;
    isEditable: boolean;
    isSystem: boolean;
    fieldType: string;
    required: boolean;
    options?: Array<{ id: string; label: string; color?: string; }>;
    settings?: any;
    uiHint?: string;
  }>;
  reporter: { id: string; email: string; fullName?: string };
  assignee: { id: string; email: string; fullName?: string } | null;
  createdAt: string;
  updatedAt: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export default function ActivityDetailModal({
  activityId,
  onClose,
  onExpand,
  onOpenRelatedActivity,
  conversation,
  boardId,
  presentation = 'modal',
}: ActivityDetailModalProps) {
  const isPanel = presentation === 'panel';
  const navigate = useNavigate();
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityDetails | null>(null);
  const [restrictedAccess, setRestrictedAccess] = useState<{ key: string; workspaceId: string } | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; email: string; fullName?: string }>>([]);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [validStatuses, setValidStatuses] = useState<ActivityDetails['currentStatus'][]>([]);
  const [explicitTransitionCount, setExplicitTransitionCount] = useState<number | undefined>(undefined);
  const [movingStatus, setMovingStatus] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activityRef = useRef<ActivityDetails | null>(null);
  activityRef.current = activity;

  const detailWorkspaceId =
    activity?.workspaceId ||
    (activity as { workspace?: { id?: string } } | null)?.workspace?.id ||
    '';
  const { caps, loading: capsLoading } = useWorkspaceCapabilities(detailWorkspaceId || null);
  const activityPermissions = useMemo(
    () =>
      deriveActivityPermissions(capsLoading ? undefined : caps, {
        activityArchived: Boolean((activity as { archivedAt?: string | null } | null)?.archivedAt),
        workspaceArchived: caps?.lifecycleStatus === 'ARCHIVED',
      }),
    [caps, capsLoading, activity],
  );

  const fetchActivityDetails = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const boardQuery = boardId ? `?boardId=${encodeURIComponent(boardId)}` : '';
      const response = await fetch(`${base}/api/activities/${activityId}${boardQuery}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.restricted && data.archived) {
          setRestrictedAccess({ key: data.key, workspaceId: data.workspaceId });
          setActivity(null);
          setUsers([]);
          return;
        }
        setRestrictedAccess(null);
        setActivity(data);
        fetchValidTransitions();
        const pickerUsers = await fetchActivityPickerUsers(base, data.workspaceId);
        setUsers(pickerUsers);
      } else {
        console.error('Failed to fetch activity details');
        setRestrictedAccess(null);
        setUsers([]);
      }
    } catch (error) {
      console.error('Failed to fetch activity details:', error);
    } finally {
      setLoading(false);
    }
  }, [activityId, boardId, base]);

  const notifyHostViews = useCallback(() => {
    emitActivityUpdated({ activityId });
  }, [activityId]);

  const typeChange = useActivityTypeChange({
    activityId,
    onSuccess: async () => {
      await fetchActivityDetails();
      notifyHostViews();
    },
  });

  useEffect(() => {
    void fetchActivityDetails();
  }, [fetchActivityDetails]);

  const fetchValidTransitions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${activityId}/valid-transitions`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setValidStatuses(data.validStatuses || []);
        setExplicitTransitionCount(
          typeof data.explicitTransitionCount === 'number' ? data.explicitTransitionCount : undefined,
        );
      }
    } catch (error) {
      console.error('Failed to fetch valid transitions:', error);
    }
  };

  const handleMoveStatus = async (statusId: string) => {
    if (!activity || statusId === activity.currentStatus.id) return;

    try {
      setMovingStatus(true);
      setSaveStatus('Saving...');
      const selectedStatus = validStatuses.find((status) => status.id === statusId);
      const { withDoneTimeGate } = await import('../lib/done-time-confirm-bus');
      const committed = await withDoneTimeGate({
        activityId,
        activityKey: activity.key,
        activityName: activity.summary,
        category: selectedStatus?.category,
        apply: async () => {
          const token = localStorage.getItem('token');
          const response = await fetch(`${base}/api/activities/${activityId}/move-to-status`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ statusId }),
          });
          if (isPermissionDenied(response)) {
            showPermissionDeniedToast();
            throw new Error('move denied');
          }
          if (!response.ok) throw new Error('move failed');
          const updatedActivity = await response.json().catch(() => null);
          setActivity(
            updatedActivity?.id
              ? { ...activity, ...updatedActivity }
              : { ...activity, currentStatus: selectedStatus || activity.currentStatus },
          );
          fetchValidTransitions();
          notifyHostViews();
        },
      });
      if (committed) {
        setSaveStatus('Saved');
        setTimeout(() => setSaveStatus(''), 2000);
      } else {
        setSaveStatus('');
      }
    } catch (error) {
      console.error('Failed to move activity:', error);
      setSaveStatus('Error');
      setTimeout(() => setSaveStatus(''), 2000);
    } finally {
      setMovingStatus(false);
    }
  };

  const handleFieldSave = useCallback(
    async (fieldId: string, value: any): Promise<boolean> => {
      const snapshot = activityRef.current;
      if (!snapshot) return false;

      try {
        setSaving(true);
        setSaveStatus('Saving...');

        const token = localStorage.getItem('token');
        const fieldKey = snapshot.fields?.find((f: any) => f.fieldId === fieldId)?.fieldKey;

        const isParent = fieldKey === 'PARENT';
        const parentPayload = { parentId: value && typeof value === 'object' ? value.id : (value || null) };

        const nextStartYmd =
          fieldId === 'startDate'
            ? (value ? String(value).slice(0, 10) : '')
            : toYmdFromActivity(snapshot.startDate);
        const nextDueYmd =
          fieldId === 'dueDate'
            ? (value ? String(value).slice(0, 10) : '')
            : toYmdFromActivity(snapshot.dueDate);
        if (nextStartYmd && nextDueYmd && nextDueYmd < nextStartYmd) {
          setSaveStatus('Due date must be on or after start date');
          setTimeout(() => setSaveStatus(''), 3000);
          return false;
        }

        if (fieldKey === 'SPRINT' && value && typeof value === 'object' && 'addSprintIds' in value) {
          const sprintResult = await patchActivitySprintField(base, activityId, value, token);
          if (sprintResult.ok && sprintResult.value) {
            setActivity((prev: any) => {
              if (!prev) return prev;
              return {
                ...prev,
                fields: Array.isArray(prev.fields)
                  ? prev.fields.map((f: any) =>
                      f.fieldKey === 'SPRINT' ? { ...f, value: sprintResult.value } : f,
                    )
                  : prev.fields,
              };
            });
            setSaveStatus('Saved');
            setTimeout(() => setSaveStatus(''), 2000);
            return true;
          }
          setSaveStatus(sprintResult.error || 'Error');
          setTimeout(() => setSaveStatus(''), 3000);
          return false;
        }

        const payload =
          fieldId === 'assigneeId'
            ? { assigneeId: value || null }
            : fieldId === 'reporterId'
              ? { reporterId: value || null }
              : fieldId === 'startDate'
                ? { startDate: value || null }
                : fieldId === 'dueDate'
                  ? { dueDate: value || null }
                  : fieldId === 'tags'
                    ? { tags: Array.isArray(value) ? value : [] }
                    : fieldKey === 'PRIORITY'
                      ? { priorityOptionId: value || null }
                      : isParent
                        ? parentPayload
                        : {
                            fieldUpdates: {
                              [fieldId]: value,
                            },
                          };

        const url = isParent
          ? `${base}/api/activities/${activityId}/parent`
          : `${base}/api/activities/${activityId}`;

        const response = await fetch(url, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          const updated = await response.json().catch(() => null);
          if (isParent) {
            setActivity((prev: any) => {
              if (!prev) return prev;
              const nextParent = updated?.parent ?? null;
              const next = {
                ...prev,
                parentId: updated?.parentId ?? parentPayload.parentId,
                parent: nextParent,
                parentChain: nextParent ? [nextParent] : [],
              };
              if (Array.isArray(next.fields)) {
                next.fields = next.fields.map((f: any) =>
                  f.fieldKey === 'PARENT'
                    ? { ...f, value: updated?.parent ?? (parentPayload.parentId ? f.value : null) }
                    : f
                );
              }
              return next;
            });
          } else {
            const updatedActivity = updated;
            const usedFieldUpdates =
              fieldId !== 'assigneeId' &&
              fieldId !== 'reporterId' &&
              fieldId !== 'startDate' &&
              fieldId !== 'dueDate' &&
              fieldId !== 'tags' &&
              fieldKey !== 'PRIORITY';
            setActivity((prev: any) => {
              if (!prev) return updatedActivity;
              let next =
                prev && updatedActivity?.id
                  ? {
                      ...prev,
                      ...updatedActivity,
                      fields: prev.fields,
                      comments: prev.comments,
                      flow: prev.flow,
                      workspaceStatuses: prev.workspaceStatuses,
                    }
                  : prev;
              if (fieldId === 'tags' && Array.isArray(value)) {
                next = { ...next, tags: value };
              }
              if (fieldId === 'startDate' || fieldId === 'dueDate') {
                next = mergeNativePlanningDate(next, fieldId, value ? String(value) : null);
              } else if (fieldKey === 'PRIORITY') {
                next = {
                  ...next,
                  priorityOptionId: value || null,
                  fields: Array.isArray(next.fields)
                    ? next.fields.map((f: any) =>
                        f.fieldKey === 'PRIORITY' ? { ...f, value: value || null } : f,
                      )
                    : next.fields,
                };
              } else if (usedFieldUpdates) {
                next = mergeActivityFieldValue(next, fieldId, value);
              }
              return next;
            });
          }
          setSaveStatus('Saved');
          notifyHostViews();
          setTimeout(() => setSaveStatus(''), 2000);
          return true;
        }
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
        return false;
      } catch (error) {
        console.error('Failed to save field:', error);
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
        return false;
      } finally {
        setSaving(false);
        setEditingField(null);
        setEditValue(null);
      }
    },
    [activityId, base, notifyHostViews]
  );

  const debouncedSave = useCallback(
    (fieldId: string, value: any) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        void handleFieldSave(fieldId, value);
      }, 500);
    },
    [handleFieldSave]
  );

  const handleFieldChange = (fieldId: string, value: any) => {
    setEditValue(value);
    debouncedSave(fieldId, value);
  };

  /** Planning dates must PATCH immediately (no debounce) so DB and GET stay aligned with the rail UI. */
  const routeFieldSave = (fieldId: string, value: any): void | Promise<boolean> => {
    if (fieldId === 'startDate' || fieldId === 'dueDate' || fieldId === 'tags') {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      return handleFieldSave(fieldId, value);
    }
    handleFieldChange(fieldId, value);
  };

  const handleSummarySave = useCallback(
    async (summary: string): Promise<boolean> => {
      if (!activity) return false;
      try {
        setSaving(true);
        setSaveStatus('Saving...');
        const token = localStorage.getItem('token');
        const response = await fetch(`${base}/api/activities/${activityId}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ summary }),
        });
        if (!response.ok) {
          setSaveStatus('Error');
          setTimeout(() => setSaveStatus(''), 2000);
          return false;
        }
        const updated = await response.json().catch(() => null);
        setActivity((prev: any) =>
          prev && updated?.id
            ? { ...prev, ...updated, summary: updated.summary ?? summary }
            : prev
              ? { ...prev, summary }
              : null
        );
        setSaveStatus('Saved');
        notifyHostViews();
        setTimeout(() => setSaveStatus(''), 2000);
        return true;
      } catch (error) {
        console.error('Failed to save summary:', error);
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
        return false;
      } finally {
        setSaving(false);
      }
    },
    [activity, activityId, base, notifyHostViews]
  );

  const handleSaveDescription = async (markdown: string) => {
    if (!activity) return;
    try {
      setSaving(true);
      setSaveStatus('Saving...');
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${activityId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description: markdown }),
      });

      if (response.ok) {
        setActivity({ ...activity, description: markdown });
        setSaveStatus('Saved');
        notifyHostViews();
        setTimeout(() => setSaveStatus(''), 2000);
      } else {
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
        throw new Error('Failed to save description');
      }
    } catch (error) {
      console.error('Failed to save description:', error);
      setSaveStatus('Error');
      setTimeout(() => setSaveStatus(''), 2000);
      throw error;
    } finally {
      setSaving(false);
    }
  };

  const handleExpand = () => {
    if (!activity) return;
    const workspaceId =
      activity.workspaceId ||
      (activity as { workspace?: { id?: string } }).workspace?.id ||
      '';
    if (onExpand) {
      onExpand(activity.id, activity.canonicalPath);
      onClose();
      return;
    }
    if (workspaceId && activity.key) {
      navigate(activityFullPagePath({ workspaceId, id: activity.id, canonicalPath: activity.canonicalPath }));
      // URL change closes overlay hosts via useCloseDetailOnLocationChange
    }
  };

  const loadingBlock = (
    <NgLoading variant="page" label="Loading activity details…" size="md" style={{ padding: 60 }} />
  );

  if (loading) {
    if (isPanel) {
      return (
        <div style={{ ...panelShellStyle, justifyContent: 'center', alignItems: 'center' }}>
          {loadingBlock}
        </div>
      );
    }
    return (
      <div style={overlayStyle} onClick={onClose}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          {loadingBlock}
        </div>
      </div>
    );
  }

  if (restrictedAccess) {
    const denied = (
      <ArchivedActivityAccessDenied
        activityKey={restrictedAccess.key}
        workspaceId={restrictedAccess.workspaceId}
        surface={isPanel ? 'panel' : 'modal'}
        onClose={onClose}
      />
    );
    if (isPanel) {
      return <div style={panelShellStyle}>{denied}</div>;
    }
    return (
      <div style={overlayStyle} onClick={onClose}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          {denied}
        </div>
      </div>
    );
  }

  if (!activity) {
    if (isPanel) {
      return (
        <div style={{ ...panelShellStyle, justifyContent: 'center', alignItems: 'center' }}>
          <p style={{ color: '#667085' }}>Activity not found</p>
        </div>
      );
    }
    return (
      <div style={overlayStyle} onClick={onClose}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          <p style={{ padding: 40, color: '#667085', textAlign: 'center' }}>Activity not found</p>
        </div>
      </div>
    );
  }

  const body = (
    <ActivityPermissionsProvider value={activityPermissions}>
    <ActivityDetailExperience conversation={conversation}
      surface={isPanel ? 'panel' : 'modal'}
      activity={activity}
      users={users}
      editingField={editingField}
      editValue={editValue}
      saveStatus={saveStatus}
      validStatuses={validStatuses}
      explicitTransitionCount={explicitTransitionCount}
      movingStatus={movingStatus}
      headerActions={(
        <div style={headerActionsStyle}>
          {isPanel ? (
            <ActionIconButton
              icon={Maximize2}
              onClick={handleExpand}
              title="Open full activity page"
            />
          ) : null}
          <ActivityDetailHeaderOverflowMenu
            activityId={activity.id}
            workspaceId={
              activity.workspaceId ||
              (activity as { workspace?: { id?: string } }).workspace?.id ||
              ''
            }
            summary={activity.summary}
            description={activity.description}
            isArchived={Boolean((activity as { archivedAt?: string | null }).archivedAt)}
            preferredParent={(() => {
              const pf = (activity.fields || []).find((f: { fieldKey?: string }) => f.fieldKey === 'PARENT');
              const v = pf?.value;
              if (v && typeof v === 'object' && v.id && v.key) {
                return {
                  id: String(v.id),
                  key: String(v.key),
                  summary: v.summary ?? null,
                  activityType: v.activityType ?? null,
                };
              }
              const p = (activity as { parent?: { id?: string; key?: string; summary?: string | null } }).parent;
              return p?.id && p?.key
                ? { id: p.id, key: p.key, summary: p.summary ?? null }
                : null;
            })()}
            onExpand={handleExpand}
            onAfterArchive={onClose}
            onAfterMove={onClose}
            canMove={activityPermissions.canMove}
            canCreate={activityPermissions.canCreate}
            canArchive={activityPermissions.canArchive}
          />
          <button onClick={onClose} style={iconButtonStyle} title="Close" data-testid="activity-detail-close">
            <X size={20} />
          </button>
        </div>
      )}
      onOpenRelatedActivity={isPanel ? onOpenRelatedActivity : undefined}
      onSaveDescription={handleSaveDescription}
      onStartEditField={(fieldId, currentValue) => {
        setEditingField(fieldId);
        setEditValue(currentValue);
      }}
      onChangeFieldValue={(value) => setEditValue(value)}
      onFieldSave={routeFieldSave}
      onCancelEditField={() => {
        setEditingField(null);
        setEditValue(null);
      }}
      onMoveStatus={handleMoveStatus}
      onShowWorkflow={() => setShowWorkflow(true)}
      onChangeActivityType={(typeId, typeName) => void typeChange.handleSelectType(typeId, typeName)}
      typeChangeDisabled={typeChange.saving}
      onSummarySave={handleSummarySave}
    />
    </ActivityPermissionsProvider>
  );

  const statusModal = (
    <ActivityChangeTypeStatusModal
      open={typeChange.statusModalOpen}
      activityKey={activity?.key}
      targetTypeName={typeChange.pendingTypeName}
      statuses={typeChange.targetStatuses}
      initialStatusId={activity?.currentStatus?.id}
      saving={typeChange.saving}
      onConfirm={typeChange.confirmStatus}
      onCancel={typeChange.cancelStatusModal}
    />
  );

  if (isPanel) {
    return (
      <>
        {body}
        {statusModal}
        {showWorkflow && activity.flow && (
          <LazyWorkflowModal
            flowId={activity.flow.id}
            currentStatus={activity.currentStatus}
            flowNodes={activity.flow.nodes}
            flowTransitions={activity.flow.transitions}
            flowName={activity.flow.name}
            flowVersion={activity.flow.currentVersion}
            flowStatus="PUBLISHED"
            activityKey={activity.key}
            onClose={() => setShowWorkflow(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div style={overlayStyle} onClick={onClose}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          {body}
        </div>
      </div>
      {statusModal}

      {/* Workflow Modal — NG-752 lazy reactflow boundary */}
      {showWorkflow && activity.flow && (
        <LazyWorkflowModal
          flowId={activity.flow.id}
          currentStatus={activity.currentStatus}
          flowNodes={activity.flow.nodes}
          flowTransitions={activity.flow.transitions}
          flowName={activity.flow.name}
          flowVersion={activity.flow.currentVersion}
          flowStatus="PUBLISHED"
          activityKey={activity.key}
          onClose={() => setShowWorkflow(false)}
        />
      )}
    </>
  );
}

function toYmdFromActivity(value: string | Date | null | undefined): string {
  if (value == null || value === '') return '';
  if (typeof value === 'string') {
    const s = value.length >= 10 ? value.slice(0, 10) : '';
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return '';
}

const panelShellStyle: React.CSSProperties = {
  height: '100%',
  minHeight: 0,
  width: '100%',
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--ng-surface-panel, #fff)',
  borderLeft: '1px solid #EAECF0',
};

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  zIndex: 1000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
};

const modalStyle: React.CSSProperties = {
  background: 'white',
  borderRadius: 12,
  width: '90%',
  maxWidth: 800,
  maxHeight: '90vh',
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
};

const headerInnerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 16,
};

const titleStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  color: '#111827',
  margin: 0
};

const eyebrowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginBottom: 8,
  color: '#667085',
  fontSize: 13,
};

const typeBadgeStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '2px 8px',
  borderRadius: 999,
  border: '1px solid #EAECF0',
  color: '#344054',
  background: '#F9FAFB',
  fontSize: 12,
  fontWeight: 500,
};

const headerActionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 8
};

const iconButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center'
};

const descriptionStyle: React.CSSProperties = {
  width: '100%',
  padding: 16,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  minHeight: 100,
  fontSize: 14,
  color: '#344054',
  whiteSpace: 'pre-wrap',
  lineHeight: 1.6
};

const placeholderStyle: React.CSSProperties = {
  padding: 40,
  background: '#F9FAFB',
  border: '1px dashed #D0D5DD',
  borderRadius: 6,
  textAlign: 'center'
};

const commentsListStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12
};

const commentItemStyle: React.CSSProperties = {
  padding: 12,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6
};

const commentHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: 12
};

