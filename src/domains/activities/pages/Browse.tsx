import { activityHref, workspaceHref } from '../../../shared/routing/readable-path';
import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { NgLoading } from '../../../shared/loading';
import MobileActivityDetailHost from '../components/MobileActivityDetailHost';
import { useNavigate } from 'react-router-dom';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { ChevronLeft, X } from 'lucide-react';
import LazyWorkflowModal from '../../activity-flows/components/LazyWorkflowModal';
import ActivityDetailView from '../components/ActivityDetailView';
import ArchivedActivityAccessDenied from '../components/ArchivedActivityAccessDenied';
import ActivityDetailHeaderOverflowMenu from '../components/ActivityDetailHeaderOverflowMenu';
import { fetchActivityPickerUsers } from '../../../shared/lib/activityUserOptions';
import { useActivityTypeChange } from '../hooks/useActivityTypeChange';
import ActivityChangeTypeStatusModal from '../components/ActivityChangeTypeStatusModal';
import { mergeActivityFieldValue, mergeNativePlanningDate } from '../lib/merge-activity-field-value';
import { patchActivitySprintField } from '../lib/patch-activity-sprint-field';
import { showConfirm } from '../../../shared/components/notice';
import { ActivityPermissionsProvider } from '../../../shared/capabilities/ActivityPermissionsContext';
import { deriveActivityPermissions } from '../../../shared/capabilities/activity-permissions';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';

interface ActivityDetails {
  workspacePath?: string;
  id: string;
  key: string;
  workspaceId: string;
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
  comments: Array<{
    id: string;
    text: string;
    author: { id: string; email: string; fullName?: string };
    createdAt: string;
    updatedAt: string;
  }>;
  reporter: { id: string; email: string; fullName?: string };
  assignee: { id: string; email: string; fullName?: string } | null;
  createdAt: string;
  updatedAt: string;
  startDate?: string | null;
  dueDate?: string | null;
  activityTypeLevel?: number | null;
}

export default function Browse() {
  const { key } = useWorkspaceRouteIds();
  const navigate = useNavigate();
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const [descriptionDirty, setDescriptionDirty] = useState(false);
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<ActivityDetails | null>(null);
  const [restrictedAccess, setRestrictedAccess] = useState<{ key: string; workspaceId: string } | null>(null);
  const [activityId, setActivityId] = useState<string | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; email: string; fullName?: string }>>([]);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [validStatuses, setValidStatuses] = useState<ActivityDetails['currentStatus'][]>([]);
  const [explicitTransitionCount, setExplicitTransitionCount] = useState<number | undefined>(undefined);
  const [movingStatus, setMovingStatus] = useState(false);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<any>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activityRef = useRef<ActivityDetails | null>(null);
  const activityIdRef = useRef<string | null>(null);
  activityRef.current = activity;
  activityIdRef.current = activityId;

  const { caps, loading: capsLoading } = useWorkspaceCapabilities(activity?.workspaceId ?? null);
  const activityPermissions = useMemo(
    () =>
      deriveActivityPermissions(capsLoading ? undefined : caps, {
        activityArchived: Boolean((activity as { archivedAt?: string | null } | null)?.archivedAt),
        workspaceArchived: caps?.lifecycleStatus === 'ARCHIVED',
      }),
    [caps, capsLoading, activity],
  );

  useEffect(() => {
    if (!descriptionDirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [descriptionDirty]);

  const reloadActivity = useCallback(async () => {
    if (key) await fetchActivityByKey();
  }, [key]);

  const typeChange = useActivityTypeChange({
    activityId: activityId || '',
    onSuccess: reloadActivity,
  });

  useEffect(() => {
    if (key) {
      fetchActivityByKey();
    }
  }, [key]);

  const fetchActivityByKey = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${key}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) {
        return;
      }

      const data = await response.json();
      if (data.restricted && data.archived) {
        setRestrictedAccess({ key: data.key, workspaceId: data.workspaceId });
        setActivity(null);
        setActivityId(null);
        return;
      }
      setRestrictedAccess(null);
      setActivity({
        ...data,
        comments: Array.isArray(data.comments) ? data.comments : [],
      });
      setActivityId(data.id);
      fetchValidTransitions(data.id);

      const pickerUsers = await fetchActivityPickerUsers(base, data.workspaceId);
      setUsers(pickerUsers);
    } catch (error) {
      console.error('Failed to fetch activity:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchValidTransitions = async (id: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${id}/valid-transitions`, {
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
    if (!activity || !activityId || statusId === activity.currentStatus.id) return;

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
          if (!response.ok) throw new Error('move failed');
          const updatedActivity = await response.json().catch(() => null);
          setActivity(
            updatedActivity?.id
              ? { ...activity, ...updatedActivity }
              : { ...activity, currentStatus: selectedStatus || activity.currentStatus },
          );
          fetchValidTransitions(activityId);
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

  const handleSummarySave = useCallback(
    async (summary: string): Promise<boolean> => {
      const id = activityIdRef.current;
      if (!id) return false;
      try {
        setSaveStatus('Saving...');
        const token = localStorage.getItem('token');
        const response = await fetch(`${base}/api/activities/${id}`, {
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
        setActivity((prev) =>
          prev
            ? {
                ...prev,
                ...(updated?.id ? updated : {}),
                summary: updated?.summary ?? summary,
              }
            : null
        );
        setSaveStatus('Saved');
        setTimeout(() => setSaveStatus(''), 2000);
        return true;
      } catch (error) {
        console.error('Failed to save summary:', error);
        setSaveStatus('Error');
        setTimeout(() => setSaveStatus(''), 2000);
        return false;
      }
    },
    [base]
  );

  const handleSaveDescription = async (markdown: string) => {
    if (!activity || !activityId) return;
    try {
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
    }
  };

  const patchActivityField = useCallback(async (fieldId: string, value: any): Promise<boolean> => {
    const act = activityRef.current;
    const id = activityIdRef.current;
    if (!act || !id) return false;

    try {
      setSaveStatus('Saving...');
      const token = localStorage.getItem('token');
      const nextStartYmd =
        fieldId === 'startDate'
          ? (value ? String(value).slice(0, 10) : '')
          : toYmdFromActivity(act.startDate);
      const nextDueYmd =
        fieldId === 'dueDate'
          ? (value ? String(value).slice(0, 10) : '')
          : toYmdFromActivity(act.dueDate);
      if (nextStartYmd && nextDueYmd && nextDueYmd < nextStartYmd) {
        setSaveStatus('Due date must be on or after start date');
        setTimeout(() => setSaveStatus(''), 3000);
        return false;
      }
      const fieldKey = act.fields?.find((f: any) => f.fieldId === fieldId)?.fieldKey;

      if (fieldKey === 'SPRINT' && value && typeof value === 'object' && 'addSprintIds' in value) {
        const sprintResult = await patchActivitySprintField(base, id, value, token);
        if (sprintResult.ok && sprintResult.value) {
          setActivity((prev) => {
            if (!prev) return null;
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
          setEditingField(null);
          return true;
        }
        setSaveStatus(sprintResult.error || 'Error');
        setTimeout(() => setSaveStatus(''), 3000);
        return false;
      }

      if (fieldKey === 'PARENT') {
        const parentId = value && typeof value === 'object' ? value.id : (value || null);
        const parentResponse = await fetch(`${base}/api/activities/${id}/parent`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ parentId }),
        });
        if (!parentResponse.ok) {
          const failed = await parentResponse.json().catch(() => null);
          setSaveStatus(failed?.error || 'Error');
          setTimeout(() => setSaveStatus(''), 3000);
          return false;
        }
        const updated = await parentResponse.json().catch(() => null);
        setActivity((prev) => {
          if (!prev) return null;
          const nextParent = updated?.parent ?? null;
          const next = {
            ...prev,
            parentId: updated?.parentId ?? parentId,
            parent: nextParent,
            parentChain: nextParent ? [nextParent] : [],
          };
          if (Array.isArray(next.fields)) {
            next.fields = next.fields.map((f: any) =>
              f.fieldKey === 'PARENT'
                ? { ...f, value: updated?.parent ?? (parentId ? f.value : null) }
                : f,
            );
          }
          return next;
        });
        setSaveStatus('Saved');
        setTimeout(() => setSaveStatus(''), 2000);
        setEditingField(null);
        return true;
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
                    : {
                        fieldUpdates: {
                          [fieldId]: value,
                        },
                      };
      const response = await fetch(`${base}/api/activities/${id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const updated = await response.json().catch(() => null);
        if (updated?.id) {
          const usedFieldUpdates =
            fieldId !== 'assigneeId' &&
            fieldId !== 'reporterId' &&
            fieldId !== 'startDate' &&
            fieldId !== 'dueDate' &&
            fieldId !== 'tags' &&
            fieldKey !== 'PRIORITY';
          setActivity((prev) => {
            if (!prev) return null;
            let next = {
              ...prev,
              ...updated,
              ...(fieldId === 'tags' && Array.isArray(value) ? { tags: value } : {}),
              comments: Array.isArray(prev.comments) ? prev.comments : [],
              fields: prev.fields,
            };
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
        setTimeout(() => setSaveStatus(''), 2000);
        setEditingField(null);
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
    }
  }, [base]);

  const handleFieldChange = (fieldId: string, value: any) => {
    if (!activityRef.current) return;

    if (fieldId === 'startDate' || fieldId === 'dueDate' || fieldId === 'tags') {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      void patchActivityField(fieldId, value);
      return;
    }

    setEditValue(value);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      void patchActivityField(fieldId, value);
    }, 500);
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <NgLoading variant="page" label="Loading activity…" size="lg" />
      </div>
    );
  }

  if (restrictedAccess) {
    return (
      <ArchivedActivityAccessDenied
        activityKey={restrictedAccess.key}
        workspaceId={restrictedAccess.workspaceId}
        surface="page"
      />
    );
  }

  if (!activity) {
    return (
      <div style={containerStyle}>
        <div style={emptyStyle}>
          <h2>Activity not found</h2>
          <button onClick={() => navigate(-1)} style={backButtonStyle}>
            Go back
          </button>
        </div>
      </div>
    );
  }

  const leaveDetail = async () => {
    if (
      descriptionDirty &&
      !(await showConfirm({
        variant: 'warning',
        title: 'Discard changes?',
        message: 'Discard unsaved description changes?',
        confirmLabel: 'Discard',
      }))
    ) {
      return;
    }
    if (window.history.length <= 1) {
      navigate(activity.workspaceId ? `${workspaceHref(activity.workspaceId, activity.workspacePath)}/activities` : '/home/search');
      return;
    }
    navigate(-1);
  };

  const detail = (
    <ActivityPermissionsProvider value={activityPermissions}>
        <ActivityDetailView
          activity={activity}
          presentation={isMobileShell ? 'mobile' : 'desktop'}
          onDescriptionDirtyChange={setDescriptionDirty}
          users={users}
          editingField={editingField}
          editValue={editValue}
          saveStatus={saveStatus}
          onSaveDescription={handleSaveDescription}
          onSummarySave={handleSummarySave}
          onStartEditField={(fieldId, currentValue) => {
            setEditingField(fieldId);
            setEditValue(currentValue);
          }}
          onChangeFieldValue={(value) => setEditValue(value)}
          onFieldSave={handleFieldChange}
          onCancelEditField={() => {
            setEditingField(null);
            setEditValue(null);
          }}
          validStatuses={validStatuses}
          explicitTransitionCount={explicitTransitionCount}
          movingStatus={movingStatus}
          onMoveStatus={handleMoveStatus}
          onChangeActivityType={
            activityId
              ? (typeId, typeName) => void typeChange.handleSelectType(typeId, typeName)
              : undefined
          }
          typeChangeDisabled={typeChange.saving}
          headerActions={(
            <div style={{ display: 'flex', gap: 8 }}>
              {isMobileShell ? null : (
                <button onClick={leaveDetail} style={iconButtonStyle} title="Back">
                  <ChevronLeft size={20} />
                </button>
              )}
              {activityId && activity.workspaceId ? (
                <ActivityDetailHeaderOverflowMenu
                  activityId={activityId}
                  workspaceId={activity.workspaceId}
                  summary={activity.summary}
                  description={activity.description}
                  isArchived={Boolean((activity as { archivedAt?: string | null }).archivedAt)}
                  preferredParent={(() => {
                    const pf = (activity.fields || []).find((f) => f.fieldKey === 'PARENT');
                    const v = pf?.value;
                    if (v && typeof v === 'object' && (v as { id?: string }).id && (v as { key?: string }).key) {
                      const row = v as {
                        id: string;
                        key: string;
                        summary?: string | null;
                        activityType?: { key?: string; name?: string; icon?: string | null; color?: string | null } | null;
                      };
                      return {
                        id: row.id,
                        key: row.key,
                        summary: row.summary ?? null,
                        activityType: row.activityType ?? null,
                      };
                    }
                    return null;
                  })()}
                  canMove={activityPermissions.canMove}
                  canCreate={activityPermissions.canCreate}
                  canArchive={activityPermissions.canArchive}
                  onAfterArchive={() => navigate(`${workspaceHref(activity.workspaceId, activity.workspacePath)}/activities`)}
                  onAfterClone={(result) => {
                    if (result.id && activity.workspaceId) {
                      navigate(activityHref(activity.workspaceId, result.id, result.canonicalPath));
                    }
                  }}
                  onAfterMove={() => navigate(`${workspaceHref(activity.workspaceId, activity.workspacePath)}/activities`)}
                />
              ) : null}
              <button onClick={leaveDetail} style={iconButtonStyle} title="Close">
                <X size={20} />
              </button>
            </div>
          )}
          onShowWorkflow={() => setShowWorkflow(true)}
        />
    </ActivityPermissionsProvider>
  );

  return (
    <>
      {isMobileShell ? (
        <MobileActivityDetailHost>
          {detail}
        </MobileActivityDetailHost>
      ) : (
        <div style={containerStyle}>{detail}</div>
      )}

      <ActivityChangeTypeStatusModal
        open={typeChange.statusModalOpen}
        activityKey={activity.key}
        targetTypeName={typeChange.pendingTypeName}
        statuses={typeChange.targetStatuses}
        initialStatusId={activity.currentStatus?.id}
        saving={typeChange.saving}
        onConfirm={typeChange.confirmStatus}
        onCancel={typeChange.cancelStatusModal}
      />

      {/* Workflow Modal */}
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

const containerStyle: React.CSSProperties = {
  minHeight: 'calc(100vh - 56px)',
  background: 'var(--ng-surface-panel, #fff)'
};

const backButtonStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 16px',
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  color: '#344054',
  cursor: 'pointer'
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

const emptyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 100,
  gap: 16
};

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
