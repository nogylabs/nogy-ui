import { workspaceHref } from '../../../shared/routing/readable-path';
import { subscribeActivityUpdated } from '../lib/activity-updated-bridge';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, ChevronDown, ChevronRight, Pen, Plus, Replace, User } from 'lucide-react';
import ActivityDetailShell, { ActivityDetailShellSurface, detailCardStyle, detailLabelStyle, detailSectionStyle } from './ActivityDetailShell';
import type { ActivityNavTarget } from '../lib/activity-nav-target';
import { activityFullPagePath } from '../lib/activity-nav-target';
import ArchivedElementBanner from '../../../shared/components/ArchivedElementBanner';
import ActivityFieldRenderer from './ActivityFieldRenderer';
import {
  getAdditionalPropertyFields,
  getExtraPlanningDateFields,
  getSlaPropertyFields,
  isPlanningDueField,
  isPlanningStartField,
  toDateInputValue,
} from '../lib/activity-rail-fields';
import ActivityCommentsSection from './ActivityCommentsSection';
import MobileActivityQuickCommentFab from './MobileActivityQuickCommentFab';
import MobileActivityQuickCommentSheet from './MobileActivityQuickCommentSheet';
import { useActivityComments } from '../comments/useActivityComments';
import ActivityAttachmentsSection from './ActivityAttachmentsSection';
import ActivityDescriptionField from './ActivityDescriptionField';
import ActivityRelationshipsSection from '../../relationships/components/ActivityRelationshipsSection';
import ActionButton from '../../../shared/components/ActionButton';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import ActivitySelector from '../../../shared/components/ActivitySelector';
import StatusSelector from '../../../shared/components/StatusSelector';
import StatusLabel from '../../../shared/components/StatusLabel';
import PriorityOptionSelector from '../../../shared/components/PriorityOptionSelector';
import LabelsSelector from '../../../shared/components/LabelsSelector';
import ChildActivityTableRow from './ChildActivityTableRow';
import { formatLocalDateYmd } from '../lib/format-activity-date';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';
import ActivityTypeIdPicker from './ActivityTypeIdPicker';
import { getLucideIconByName } from '../../../shared/lib/lucideIcon';
import { getCurrentUser } from '../../../shared/lib/auth';
import TimeAndEstimatePanel from './time/TimeAndEstimatePanel';
import WorklogsSection from './time/WorklogsSection';
import DoneTimeConfirmModal from './time/DoneTimeConfirmModal';
import { useSharedBoardClock } from './time/useSharedBoardClock';
import { fetchTimeSummary, type TimeSummary } from '../api/activity-time-api';
import ActivityMoveModal from './ActivityMoveModal';
import LinkSubworkspaceChildrenModal from './LinkSubworkspaceChildrenModal';
import { useActivityPermissions } from '../../../shared/capabilities/ActivityPermissionsContext';
import { showToast } from '../../../shared/components/toast';

type UserOption = UserSelectorOption;

type DetailField = {
  fieldId: string;
  fieldName: string;
  fieldKey: string;
  value: any;
  isEditable: boolean;
  isSystem: boolean;
  fieldType: string;
  required: boolean;
  options?: Array<{ id: string; label: string; color?: string }>;
  settings?: any;
  uiHint?: string;
};

type StatusHistoryItem = {
  id?: string;
  status: any;
  actor?: any;
  enteredAt?: string;
  exitedAt?: string | null;
  createdAt?: string;
  changedAt?: string;
  date?: string;
  durationMs?: number;
};

type ActivityHistoryItem = {
  id: string;
  type?: string;
  kind?: string;
  actor?: any;
  user?: string;
  message?: string;
  text?: string;
  createdAt?: string;
  timestamp?: string;
};

type ActivityDetailExperienceProps = {
  conversation?: React.ReactNode;
  surface: ActivityDetailShellSurface;
  presentation?: 'desktop' | 'mobile';
  onDescriptionDirtyChange?: (dirty: boolean) => void;
  activity: any;
  users: UserOption[];
  editingField: string | null;
  editValue: any;
  saveStatus: string;
  validStatuses?: Array<{ id: string; name: string; color?: string }>;
  /** From GET …/valid-transitions; used to draw separator between explicit vs global-only targets. */
  explicitTransitionCount?: number;
  movingStatus?: boolean;
  headerActions?: ReactNode;
  canEditDescription?: boolean;
  onSaveDescription: (markdown: string) => Promise<void>;
  onStartEditField: (fieldId: string, currentValue: any) => void;
  onChangeFieldValue: (value: any) => void;
  /** Return `false` or Promise<false> when persistence failed (planning dates revert local draft). */
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEditField: () => void;
  onMoveStatus?: (statusId: string) => void;
  onShowWorkflow?: () => void;
  /** NG-401: click type label → change type (same scheme level). */
  onChangeActivityType?: (targetTypeId: string, targetTypeName?: string) => void;
  typeChangeDisabled?: boolean;
  /** NG-402 Phase 0.1: inline summary edit from header (native PATCH `summary`). */
  onSummarySave?: (summary: string) => void | boolean | Promise<boolean | void>;
  /** Panel: open another activity in the same overlay without URL change (NGDEV-462). */
  onOpenRelatedActivity?: (target: ActivityNavTarget) => void;
};

const SCOE_SAMPLE_FALLBACKS: Record<string, { description: string; assignee: string; tags: string[] }> = {
  'SCOE-1': {
    description: 'This feature implements a comprehensive user authentication system including login pages, signup flow, password reset functionality, session management, and OAuth integration. The system should be secure, scalable, and user-friendly.',
    assignee: 'John Smith',
    tags: ['authentication', 'security', 'backend', 'frontend'],
  },
  'SCOE-2': {
    description: 'Build a modern, responsive login page that includes email/password fields, validation, error messages, "Remember me" checkbox, and "Forgot password" link. The page should follow the design system and be accessible.',
    assignee: 'Alice Johnson',
    tags: ['frontend', 'ui', 'authentication'],
  },
  'SCOE-3': {
    description: 'Create a React component for the login form using React Hook Form for validation. The component should handle email and password inputs, show validation errors, and emit form submission events. Include unit tests.',
    assignee: 'Alice Johnson',
    tags: ['frontend', 'react', 'component'],
  },
};

export default function ActivityDetailExperience({
  conversation,
  surface,
  presentation = 'desktop',
  onDescriptionDirtyChange,
  activity,
  users,
  editingField,
  editValue,
  saveStatus,
  validStatuses = [],
  explicitTransitionCount,
  movingStatus = false,
  headerActions,
  canEditDescription = true,
  onSaveDescription,
  onStartEditField,
  onChangeFieldValue,
  onFieldSave,
  onCancelEditField,
  onMoveStatus,
  onShowWorkflow,
  onChangeActivityType,
  typeChangeDisabled = false,
  onSummarySave,
  onOpenRelatedActivity,
}: ActivityDetailExperienceProps) {
  const navigate = useNavigate();
  const isArchived = Boolean((activity as { archivedAt?: string | null }).archivedAt);
  const perms = useActivityPermissions();
  const viewOnly = !perms.canEdit && !perms.canTransition;
  const effectiveOnSummarySave = perms.canEdit ? onSummarySave : undefined;
  const panelInPlaceNav = surface === 'panel' && typeof onOpenRelatedActivity === 'function';

  const openActivityTarget = useCallback(
    (target: ActivityNavTarget, mode: 'related' | 'fullPage') => {
      const ws =
        target.workspaceId ||
        activity.workspaceId ||
        (activity as { workspace?: { id?: string } }).workspace?.id;
      if (mode === 'related' && panelInPlaceNav && target.id) {
        onOpenRelatedActivity!({
          id: target.id,
          key: target.key,
          workspaceId: ws,
        });
        return;
      }
      if (ws && target.id) {
        navigate(activityFullPagePath({ workspaceId: ws, id: target.id, canonicalPath: target.canonicalPath }));
      }
    },
    [activity, navigate, onOpenRelatedActivity, panelInPlaceNav],
  );
  const sharedComments = useActivityComments(activity?.id);
  const [quickCommentOpen, setQuickCommentOpen] = useState(false);
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);
  const [quickCommentError, setQuickCommentError] = useState<string | null>(null);
  const workspaceIdForArchive =
    (activity as { workspaceId?: string }).workspaceId ||
    (activity as { workspace?: { id?: string } }).workspace?.id ||
    '';
  const effectiveCanEditDescription = perms.canEdit && !isArchived && canEditDescription;
  const [editingSummary, setEditingSummary] = useState(false);
  const [tempSummary, setTempSummary] = useState('');
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(3);
  const [localPlanningDates, setLocalPlanningDates] = useState({ startDate: '', dueDate: '' });
  const [statusHistoryItems, setStatusHistoryItems] = useState<StatusHistoryItem[]>([]);
  const [activityHistoryItems, setActivityHistoryItems] = useState<ActivityHistoryItem[]>([]);
  const [activityHistoryCursor, setActivityHistoryCursor] = useState<string | null>(null);
  const [childActivities, setChildActivities] = useState<any[]>(() => (Array.isArray(activity.children) ? activity.children : []));
  const childHasLiveSession = childActivities.some((c) => Boolean(c?.activeSessionStartedAt));
  const childNowMs = useSharedBoardClock(childHasLiveSession);
  const [isAddingChild, setIsAddingChild] = useState(false);
  const [isLinkChildOpen, setIsLinkChildOpen] = useState(false);
  const [newChildSummary, setNewChildSummary] = useState('');
  const [creatingChild, setCreatingChild] = useState(false);
  const [createChildError, setCreateChildError] = useState<string | null>(null);
  const [childTypeOptions, setChildTypeOptions] = useState<
    Array<{ id: string; key: string; name: string; icon?: string | null; color?: string | null }>
  >([]);
  const [selectedChildTypeId, setSelectedChildTypeId] = useState<string>('');
  const [childMoveTarget, setChildMoveTarget] = useState<{
    activityId: string;
    preferredActivityTypeId: string | null;
  } | null>(null);
  const [timeRefreshKey, setTimeRefreshKey] = useState(0);
  const [earlyConfirmOpen, setEarlyConfirmOpen] = useState(false);
  const [openLogSignal, setOpenLogSignal] = useState(0);
  const [timeSummary, setTimeSummary] = useState<TimeSummary | null>(null);
  const currentUser = getCurrentUser();
  const currentUserId = currentUser?.id || currentUser?.userId || '';
  const canChooseAuthor = perms.canManageOthersTime;
  const fields: DetailField[] = activity.fields || [];

  useEffect(() => {
    if (!activity?.id) return;
    void fetchTimeSummary(activity.id)
      .then(setTimeSummary)
      .catch(() => setTimeSummary(null));
  }, [activity?.id, timeRefreshKey]);

  const selectorUsers = useMemo((): UserSelectorOption[] => {
    const byId = new Map<string, UserSelectorOption>();
    for (const u of users) {
      byId.set(u.id, {
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        avatarFileId: u.avatarFileId ?? null,
      });
    }
    const overlay = (node: { id?: string; email?: string; fullName?: string | null; avatarFileId?: string | null } | null | undefined) => {
      if (!node?.id) return;
      const prev = byId.get(node.id) ?? { id: node.id, email: node.email || '', fullName: node.fullName ?? undefined };
      byId.set(node.id, {
        ...prev,
        email: node.email || prev.email,
        fullName: node.fullName ?? prev.fullName,
        avatarFileId: node.avatarFileId ?? prev.avatarFileId ?? null,
      });
    };
    overlay(activity?.reporter);
    overlay(activity?.assignee);
    return [...byId.values()];
  }, [users, activity?.reporter, activity?.assignee]);

  useEffect(() => {
    setChildActivities(Array.isArray(activity.children) ? activity.children : []);
    setIsAddingChild(false);
    setIsLinkChildOpen(false);
    setNewChildSummary('');
    setCreatingChild(false);
    setCreateChildError(null);
    setChildTypeOptions([]);
    setSelectedChildTypeId('');
  }, [activity.id, activity.updatedAt]);

  useEffect(() => {
    if (!activity?.id) return;
    // Load for add-child picker and inline type changes on existing children
    const caps = (activity as { capabilities?: { canAddChild?: boolean } }).capabilities;
    if (!isAddingChild && childActivities.length === 0 && !caps?.canAddChild) return;
    let cancelled = false;
    const load = async () => {
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
        const token = localStorage.getItem('token');
        const res = await fetch(`${base}/api/activities/${activity.id}/child-type-options`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => null);
        if (cancelled || !res.ok) return;
        const items = Array.isArray(data?.items) ? data.items : [];
        setChildTypeOptions(items);
        setSelectedChildTypeId((prev) => prev || data?.defaultTypeId || items[0]?.id || '');
      } catch {
        if (!cancelled) setChildTypeOptions([]);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [
    isAddingChild,
    activity?.id,
    childActivities.length,
    (activity as { capabilities?: { canAddChild?: boolean } }).capabilities?.canAddChild,
  ]);

  useEffect(() => {
    setLocalPlanningDates({
      startDate: toDateInputValue(activity.startDate),
      dueDate: toDateInputValue(activity.dueDate),
    });
  }, [activity.id, activity.startDate, activity.dueDate]);

  useEffect(() => {
    setEditingSummary(false);
    setTempSummary('');
  }, [activity.id]);

  const startSummaryEdit = () => {
    if (!onSummarySave) return;
    setTempSummary(activity.summary || '');
    setEditingSummary(true);
  };

  const commitSummaryEdit = async () => {
    if (!onSummarySave) {
      setEditingSummary(false);
      return;
    }
    const trimmed = tempSummary.trim();
    if (!trimmed) {
      setTempSummary(activity.summary || '');
      setEditingSummary(false);
      return;
    }
    if (trimmed === (activity.summary || '').trim()) {
      setEditingSummary(false);
      return;
    }
    try {
      const ret = onSummarySave(trimmed);
      const ok = await Promise.resolve(ret);
      if (ok === false) {
        setTempSummary(activity.summary || '');
      } else {
        setEditingSummary(false);
      }
    } catch {
      setTempSummary(activity.summary || '');
      setEditingSummary(false);
    }
  };

  const cancelSummaryEdit = () => {
    setTempSummary(activity.summary || '');
    setEditingSummary(false);
  };

  const persistPlanningDate = useCallback(
    async (which: 'startDate' | 'dueDate', raw: string) => {
      const next = raw || '';
      setLocalPlanningDates((d) => ({ ...d, [which]: next }));
      try {
        const ret = onFieldSave(which, next || null);
        const settled = await Promise.resolve(ret);
        if (settled === false) {
          setLocalPlanningDates((d) => ({
            ...d,
            [which]: toDateInputValue(which === 'startDate' ? activity.startDate : activity.dueDate),
          }));
        }
      } catch {
        setLocalPlanningDates({
          startDate: toDateInputValue(activity.startDate),
          dueDate: toDateInputValue(activity.dueDate),
        });
      }
    },
    [onFieldSave]
  );

  const handleCreateChild = async () => {
    const summary = newChildSummary.trim();
    if (!summary || creatingChild) return;
    try {
      setCreatingChild(true);
      setCreateChildError(null);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/activities/${activity.id}/children`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary,
          ...(selectedChildTypeId ? { activityTypeId: selectedChildTypeId } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setCreateChildError((data && (data.error || data.message)) || 'Failed to create child activity');
        return;
      }
      setChildActivities((prev) => [data, ...prev]);
      setNewChildSummary('');
      setIsAddingChild(false);
    } catch (err) {
      console.error('Create child failed:', err);
      setCreateChildError('Failed to create child activity');
    } finally {
      setCreatingChild(false);
    }
  };
  const fallback = SCOE_SAMPLE_FALLBACKS[activity.key] || null;
  const description = activity.description || fallback?.description || '';
  const assigneeLabel = userLabel(activity.assignee) || fallback?.assignee || 'Unassigned';
  const reporterLabel = userLabel(activity.reporter) || 'Unknown';
  const labels = getActivityLabels(fields, fallback?.tags, activity.tags);
  const specialFields = useMemo(() => getSpecialFields(fields), [fields]);
  const childPriorityOptions = useMemo(
    () =>
      (specialFields.priority?.options || []).map((option) => ({
        id: option.id,
        label: option.label,
        color: option.color,
      })),
    [specialFields.priority],
  );

  const handleChildRowUpdated = useCallback((childId: string, next: any) => {
    setChildActivities((prev) => prev.map((c) => (c.id === childId ? { ...c, ...next } : c)));
    // Child status/time confirm updates rollups — refresh Time & Estimate without full reload.
    setTimeRefreshKey((n) => n + 1);
  }, []);
  const additionalPropertyFields = useMemo(() => getAdditionalPropertyFields(fields), [fields]);
  const extraPlanningDateFields = useMemo(() => getExtraPlanningDateFields(fields), [fields]);
  const isServiceRequest = Boolean(activity.serviceDesk);
  const [clockUpdate, setClockUpdate] = useState<{id:string; fields:DetailField[]}>();
  useEffect(()=>{
    if (!isServiceRequest || !activity.id) return;
    const id=activity.id;
    let pending:AbortController | undefined;
    const refresh=async()=>{
      if (document.hidden) return;
      pending?.abort();
      const controller=pending=new AbortController();
      try {
        const response=await fetch(getRuntimeApiBase()+'/api/activities/'+encodeURIComponent(id),{
          headers:{ Authorization:'Bearer '+localStorage.getItem('token') }, signal:controller.signal,
        });
        if (!response.ok) return;
        const next=await response.json();
        if (!controller.signal.aborted) setClockUpdate({id,fields:getSlaPropertyFields<DetailField>(next.fields || [])});
      } catch { /* Keep the last server baseline while offline. */ }
    };
    const off=subscribeActivityUpdated(event=>{if(event.activityId===id)void refresh()});
    document.addEventListener('visibilitychange',refresh);
    const daily=window.setInterval(refresh,86400000);
    return ()=>{off();pending?.abort();document.removeEventListener('visibilitychange',refresh);window.clearInterval(daily)};
  },[isServiceRequest,activity.id]);
  const slaPropertyFields = useMemo(()=>{
    const current=getSlaPropertyFields(fields);
    const latest=clockUpdate && clockUpdate.id===activity.id ? clockUpdate.fields : [];
    const stamp=(list:DetailField[])=>Math.max(0,...list.map(f=>f.value?.serverTime||0));
    return (stamp(latest)>stamp(current)?latest:current).filter(f=>f.value?.state);
  },[fields,clockUpdate,activity.id]);
  const statusHistory = getStatusHistory(activity, statusHistoryItems);
  const activityHistory = getActivityHistory(activity, assigneeLabel, reporterLabel, activityHistoryItems);
  const visibleHistory = activityHistory.slice(0, visibleHistoryCount);
  // Prefer workspace-scoped full status list (to show all + disable invalid),
  // but fall back to current+valid when not available.
  const statusOptions = (
    Array.isArray(activity?.workspaceStatuses) && activity.workspaceStatuses.length > 0
      ? activity.workspaceStatuses
      : [
          activity.currentStatus,
          ...validStatuses.filter((status) => status.id !== activity.currentStatus?.id),
        ]
  ).filter(Boolean);

  useEffect(() => {
    let cancelled = false;

    const fetchHistory = async () => {
      if (!activity.id) return;

      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
        const token = localStorage.getItem('token');
        const [statusResponse, historyResponse] = await Promise.all([
          fetch(`${base}/api/activities/${activity.id}/status-history`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${base}/api/activities/${activity.id}/history?limit=20`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!cancelled && statusResponse.ok) {
          const data = await statusResponse.json();
          setStatusHistoryItems(Array.isArray(data.items) ? data.items : []);
        }

        if (!cancelled && historyResponse.ok) {
          const data = await historyResponse.json();
          setActivityHistoryItems(Array.isArray(data.items) ? data.items : []);
          setActivityHistoryCursor(data.nextCursor || null);
          setVisibleHistoryCount(3);
        }
      } catch (error) {
        console.error('Failed to fetch activity history:', error);
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [activity.id, activity.currentStatus?.id, activity.updatedAt, activity.completedAt]);

  const handleLoadMoreHistory = async () => {
    if (!activity.id || !activityHistoryCursor) {
      setVisibleHistoryCount((count) => Math.min(count + 10, activityHistory.length));
      return;
    }

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${activity.id}/history?limit=20&cursor=${activityHistoryCursor}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        const nextItems = Array.isArray(data.items) ? data.items : [];
        setActivityHistoryItems((items) => [...items, ...nextItems]);
        setActivityHistoryCursor(data.nextCursor || null);
        setVisibleHistoryCount((count) => count + nextItems.length);
      }
    } catch (error) {
      console.error('Failed to load more activity history:', error);
    }
  };

  const summaryNode = (
    <div style={titleRowStyle}>
      {editingSummary && effectiveOnSummarySave ? (
        <input
          type="text"
          value={tempSummary}
          onChange={(e) => setTempSummary(e.target.value)}
          onBlur={() => void commitSummaryEdit()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void commitSummaryEdit();
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              cancelSummaryEdit();
            }
          }}
          autoFocus
          style={titleInputStyle}
          aria-label="Activity summary"
        />
      ) : (
        <>
          <h2 style={titleStyle}>{activity.summary}</h2>
          {effectiveOnSummarySave ? (
            <button
              type="button"
              onClick={startSummaryEdit}
              style={titlePenButtonStyle}
              title="Edit summary"
              aria-label="Edit summary"
            >
              <Pen size={14} />
            </button>
          ) : null}
        </>
      )}
    </div>
  );

  const mobileHeader = (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <div style={{ ...breadcrumbStyle, flex: 1, marginBottom: 0 }}>
          <span style={{ ...breadcrumbButtonStyle, color: '#111827', fontWeight: 600 }}>{activity.key}</span>
          <ChevronRight size={13} />
          {onChangeActivityType && activity.workspaceId && (perms.canEdit || perms.canTransition) ? (
            <ActivityTypeIdPicker
              variant="badge"
              workspaceId={activity.workspaceId}
              level={activity.activityTypeLevel ?? null}
              value={activity.activityType?.id || ''}
              onChange={(typeId, typeName) => {
                if (typeId === activity.activityType?.id) return;
                onChangeActivityType(typeId, typeName);
              }}
              disabled={typeChangeDisabled || !perms.canEdit || !perms.canTransition}
              placeholder={activity.activityType?.name || 'Activity'}
            />
          ) : (
            <span style={typeBadgeStyle}>{activity.activityType?.name || 'Activity'}</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {viewOnly ? (
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: '#667085',
                background: '#F2F4F7',
                borderRadius: 6,
                padding: '4px 8px',
                whiteSpace: 'nowrap',
              }}
            >
              View only
            </span>
          ) : null}
          {headerActions}
        </div>
      </div>
  );

  const header = (
    <div style={headerInnerStyle}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={breadcrumbStyle}>
          <button
            type="button"
            style={breadcrumbButtonStyle}
            onClick={() => {
              const workspaceId = activity.workspaceId || activity.workspace?.id;
              if (workspaceId) {
                navigate(`${workspaceHref(workspaceId, activity.workspacePath)}/activities`);
              }
            }}
          >
            {workspaceKey(activity.key)}
          </button>
          {Array.isArray(activity.parentChain) && activity.parentChain.length > 0 && (
            <>
              {activity.parentChain.map((p: any) => (
                <span key={p.id || p.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ChevronRight size={13} />
                  <button
                    type="button"
                    style={breadcrumbButtonStyle}
                    onClick={() => {
                      if (!p.id && !p.key) return;
                      openActivityTarget(
                        {
                          id: String(p.id || ''),
                          key: p.key || undefined,
                          workspaceId: activity.workspaceId || activity.workspace?.id,
                        },
                        'related',
                      );
                    }}
                  >
                    {p.key || p.id}
                  </button>
                </span>
              ))}
            </>
          )}
          <ChevronRight size={13} />
          <button
            type="button"
            style={{ ...breadcrumbButtonStyle, color: '#111827', fontWeight: 500 }}
            data-testid="activity-detail-own-key"
            onClick={() => {
              openActivityTarget(
                {
                  id: String(activity.id || ''),
                  key: activity.key || undefined,
                  workspaceId: activity.workspaceId || activity.workspace?.id,
                },
                'fullPage',
              );
            }}
          >
            {activity.key}
          </button>
          {onChangeActivityType && activity.workspaceId && (perms.canEdit || perms.canTransition) ? (
            <ActivityTypeIdPicker
              variant="badge"
              workspaceId={activity.workspaceId}
              level={activity.activityTypeLevel ?? null}
              value={activity.activityType?.id || ''}
              onChange={(typeId, typeName) => {
                if (typeId === activity.activityType?.id) return;
                onChangeActivityType(typeId, typeName);
              }}
              disabled={typeChangeDisabled || !perms.canEdit || !perms.canTransition}
              placeholder={activity.activityType?.name || 'Activity'}
            />
          ) : (
            <span style={typeBadgeStyle}>{activity.activityType?.name || 'Activity'}</span>
          )}
        </div>
        <div style={titleRowStyle}>
          {editingSummary && effectiveOnSummarySave ? (
            <input
              type="text"
              value={tempSummary}
              onChange={(e) => setTempSummary(e.target.value)}
              onBlur={() => void commitSummaryEdit()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void commitSummaryEdit();
                }
                if (e.key === 'Escape') {
                  e.preventDefault();
                  cancelSummaryEdit();
                }
              }}
              autoFocus
              style={titleInputStyle}
              aria-label="Activity summary"
            />
          ) : (
            <>
              <h2 style={titleStyle}>{activity.summary}</h2>
              {effectiveOnSummarySave ? (
                <button
                  type="button"
                  onClick={startSummaryEdit}
                  style={titlePenButtonStyle}
                  title="Edit summary"
                  aria-label="Edit summary"
                >
                  <Pen size={14} />
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, flexShrink: 0 }}>
        {viewOnly ? (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: '#667085',
              background: '#F2F4F7',
              borderRadius: 6,
              padding: '4px 8px',
              whiteSpace: 'nowrap',
              marginTop: 4,
            }}
          >
            View only
          </span>
        ) : null}
        {headerActions}
      </div>
    </div>
  );

  const childCapabilities = (activity as {
    capabilities?: {
      canAddChild?: boolean;
      canLinkChild?: boolean;
      linkChildHasCandidates?: boolean;
    };
  }).capabilities;
  const showAddChild =
    Boolean(childCapabilities?.canAddChild) && perms.canCreate && !isArchived && !viewOnly;
  const showLinkChild =
    Boolean(childCapabilities?.canLinkChild) && perms.canEdit && !isArchived && !viewOnly;
  const linkChildEnabled =
    showLinkChild && childCapabilities?.linkChildHasCandidates !== false && !creatingChild;
  const hasChildRows = childActivities.length > 0;
  const showChildrenSection = showAddChild || showLinkChild || hasChildRows;
  const childrenSectionLabel = 'Child Activities';

  const mobileSectionStyle: CSSProperties = {
    marginBottom: 24,
    paddingBottom: 24,
    borderBottom: '1px solid #EAECF0',
  };
  const sectionStyle = presentation === 'mobile' ? mobileSectionStyle : detailSectionStyle;

  const childrenSection = !showChildrenSection ? null : (
    <section style={sectionStyle}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <label style={{ ...detailLabelStyle, marginBottom: 0 }}>{childrenSectionLabel}</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {showAddChild ? (
            <ActionButton
              text="Add child"
              icon={Plus}
              color="gray"
              enabled={!creatingChild}
              onClick={() => setIsAddingChild(true)}
            />
          ) : null}
          {showLinkChild ? (
            <ActionButton
              text="Link child"
              icon={Plus}
              color="gray"
              enabled={linkChildEnabled}
              title={
                childCapabilities?.linkChildHasCandidates === false
                  ? 'No linkable activities'
                  : undefined
              }
              onClick={() => {
                if (linkChildEnabled) setIsLinkChildOpen(true);
              }}
            />
          ) : null}
        </div>
      </div>
      <div style={{ height: 8 }} />
      {showAddChild && isAddingChild && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          {childTypeOptions.length > 1 ? (
            <div style={{ flexShrink: 0 }}>
              <ActivityTypeTagSelector
                variant="icon"
                types={childTypeOptions.map((t) => ({
                  key: t.id,
                  name: t.name,
                  icon: t.icon,
                  color: t.color,
                }))}
                value={selectedChildTypeId}
                onChange={(typeId) => setSelectedChildTypeId(typeId || '')}
                disabled={creatingChild}
                allowClear={false}
                placeholder="Type"
              />
            </div>
          ) : childTypeOptions.length === 1 ? (
            (() => {
              const t = childTypeOptions[0];
              const Icon = t.icon ? getLucideIconByName(t.icon) : null;
              return Icon ? (
                <span title={t.name} style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                  <Icon size={18} style={{ color: t.color || '#667085' }} />
                </span>
              ) : null;
            })()
          ) : null}
          <input
            value={newChildSummary}
            onChange={(e) => setNewChildSummary(e.target.value)}
            placeholder="Child summary…"
            style={{
              flex: 1,
              minWidth: 0,
              padding: '8px 10px',
              border: '1px solid #EAECF0',
              borderRadius: 8,
              fontSize: 13,
              outline: 'none',
            }}
            disabled={creatingChild}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleCreateChild();
              if (e.key === 'Escape') {
                setIsAddingChild(false);
                setNewChildSummary('');
              }
            }}
          />
          <ActionButton text="Create" color="black" enabled={!creatingChild && Boolean(newChildSummary.trim())} onClick={() => void handleCreateChild()} />
        </div>
      )}
      {createChildError ? <div style={{ ...detailCardStyle, borderColor: '#FDA29B', background: '#FEF3F2', color: '#B42318' }}>{createChildError}</div> : null}

      {childActivities.length > 0 ? (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#F9FAFB' }}>
                <th style={{ ...childThStyle, ...childTypeThStyle }}>Type</th>
                <th style={childThStyle}>Key</th>
                <th style={childThStyle}>Summary</th>
                <th style={childThStyle}>{surface === 'panel' ? 'Asg' : 'Assignee'}</th>
                <th style={childThStyle}>Status</th>
                <th style={childThStyle}>Spent</th>
                {surface === 'page' ? <th style={childThStyle}>Priority</th> : null}
              </tr>
            </thead>
            <tbody>
              {childActivities.map((c: any) => (
                <ChildActivityTableRow
                  key={c.id}
                  child={c}
                  surface={surface === 'panel' ? 'panel' : 'page'}
                  workspaceId={c.workspaceId || activity.workspaceId || activity.workspace?.id || ''}
                  selectorUsers={selectorUsers}
                  priorityOptions={childPriorityOptions}
                  workspaceStatuses={statusOptions}
                  typeOptions={childTypeOptions}
                  onChildUpdated={handleChildRowUpdated}
                  onRequestMoveForTypeChange={(childId, preferredActivityTypeId) =>
                    setChildMoveTarget({ activityId: childId, preferredActivityTypeId })
                  }
                  onOpenChild={
                    panelInPlaceNav
                      ? (child) =>
                          openActivityTarget(
                            {
                              id: child.id,
                              canonicalPath: child.canonicalPath,
                              key: child.key,
                              workspaceId:
                                c.workspaceId || activity.workspaceId || activity.workspace?.id,
                            },
                            'related',
                          )
                      : undefined
                  }
                  nowMs={childNowMs}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div style={emptyTextStyle}>No child activities.</div>
      )}
    </section>
  );

  const activityHistorySection = (
    <section style={sectionStyle}>
      <label style={detailLabelStyle}>Activity History</label>
      <div style={historyListStyle}>
        {visibleHistory.map((event) => (
          <div key={event.id} style={historyItemStyle}>
            <div style={historyIconStyle}>{event.kind === 'completed' ? <CheckCircle2 size={16} /> : <User size={16} />}</div>
            <div style={{ flex: 1 }}>
              <p style={historyTextStyle}>{event.user ? <><strong>{event.user}</strong> {event.text}</> : event.text}</p>
              <p style={mutedSmallStyle}>{event.timestamp}</p>
            </div>
          </div>
        ))}
        {(visibleHistoryCount < activityHistory.length || activityHistoryCursor) && (
          <button style={loadMoreButtonStyle} onClick={handleLoadMoreHistory}>
            <ChevronDown size={16} />
            Load More
          </button>
        )}
      </div>
    </section>
  );

  const worklogsSectionEarly = activity?.id ? (
    <section id="activity-worklogs" style={sectionStyle}>
      <WorklogsSection
        activityId={activity.id}
        activityKey={activity.key || activity.id}
        activityName={activity.summary || ''}
        users={selectorUsers}
        canChooseAuthor={canChooseAuthor}
        currentUserId={currentUserId}
        readOnly={isArchived || !perms.canLogTime}
        presentation={presentation === 'mobile' ? 'sheet' : 'dialog'}
        refreshKey={timeRefreshKey}
        openLogSignal={openLogSignal}
        onChanged={() => setTimeRefreshKey((n) => n + 1)}
      />
    </section>
  ) : null;

  const main = (
    <>
      {isArchived && workspaceIdForArchive ? (
        <ArchivedElementBanner workspaceId={workspaceIdForArchive} elementLabel={`Activity ${activity.key}`} />
      ) : null}
      <section style={detailSectionStyle}>
        <label style={detailLabelStyle}>
          Description
          {saveStatus && (
            <span style={{ ...saveStatusStyle, color: saveStatus === 'Saved' ? '#10B981' : saveStatus === 'Saving...' ? '#667085' : '#EF4444' }}>
              {saveStatus}
            </span>
          )}
        </label>
        <ActivityDescriptionField
          activityId={activity.id}
          description={description}
          canEdit={effectiveCanEditDescription}
          saveStatus={saveStatus}
          onSave={onSaveDescription}
          onDirtyChange={onDescriptionDirtyChange}
        />
      </section>

      {childrenSection}
      <StatusHistorySection items={statusHistory} style={sectionStyle} />
      <ActivityAttachmentsSection activityId={activity.id} allowUpload={perms.canAttach} />
      {activityHistorySection}

      <section style={detailSectionStyle}>
        <label style={detailLabelStyle}>Comments</label>
        <ActivityCommentsSection
          activityId={activity.id}
          submitLabel="Add Comment"
          controller={sharedComments}
          highlightId={highlightedCommentId}
          canCompose={perms.canComment}
          serviceDesk={activity.serviceDesk ? {
            workspaceId: activity.workspaceId || activity.workspace?.id || '',
            portalId: activity.serviceDesk.portalId,
            ref: activity.serviceDesk.ref,
          } : undefined}
        />
      </section>
      {worklogsSectionEarly}
    </>
  );

  const propertyFields = (
        <div style={railSectionStyle}>
          <PropertyLabel label="Status" />
          <StatusSelector
            currentStatusId={activity.currentStatus?.id || ''}
            allStatuses={statusOptions}
            validNextStatuses={validStatuses}
            explicitTransitionCount={explicitTransitionCount}
            disabled={!onMoveStatus || movingStatus || statusOptions.length <= 1 || !perms.canTransition}
            onChange={(nextStatusId) => onMoveStatus?.(nextStatusId)}
          />
          {slaPropertyFields.map((field) => (
            <div key={field.fieldId}>
              <PropertyLabel label={field.fieldName} />
              <ActivityFieldRenderer
                field={field as any}
                editingField={null}
                editValue={null}
                users={selectorUsers}
                onChange={() => undefined}
                onCommit={() => undefined}
                onKeyDown={() => undefined}
                onStartEdit={() => undefined}
                readOnly
              />
            </div>
          ))}
          {activity.flow && onShowWorkflow && (
            <ActionButton
              text="View Flow"
              icon={Replace}
              color="black"
              enabled={!movingStatus}
              onClick={onShowWorkflow}
            />
          )}

          {/* Parent before Assignee — hidden on service-desk requests (G8). */}
          {!isServiceRequest && fields.find((f) => f.fieldKey === 'PARENT') ? (
            <>
              <PropertyLabel label="Parent" />
              <ActivitySelector
                activityId={activity.id}
                workspaceId={activity.workspaceId || activity.workspace?.id || null}
                disabled={!perms.canEdit}
                openSelectedOnClick
                onOpenSelected={
                  panelInPlaceNav
                    ? (item) =>
                        openActivityTarget(
                          {
                            id: item.id,
                            key: item.key,
                            workspaceId: activity.workspaceId || activity.workspace?.id,
                          },
                          'related',
                        )
                    : undefined
                }
                value={
                  (() => {
                    const pf = fields.find((f) => f.fieldKey === 'PARENT');
                    const v = pf?.value;
                    return v && typeof v === 'object' ? v : null;
                  })()
                }
                onChange={(next) => {
                  const pf = fields.find((f) => f.fieldKey === 'PARENT');
                  if (!pf) return;
                  onFieldSave(pf.fieldId, next);
                }}
                placeholder="No parent"
                allowClear
              />
            </>
          ) : null}

          {specialFields.priority && (
            <>
              <PropertyLabel label="Priority" />
              <PriorityOptionSelector
                value={
                  typeof specialFields.priority.value === 'string'
                    ? specialFields.priority.value
                    : null
                }
                options={(specialFields.priority.options || []).map((option) => ({
                  id: option.id,
                  label: option.label,
                  color: option.color,
                }))}
                disabled={!specialFields.priority.isEditable || !perms.canEdit}
                onChange={(optionId) => {
                  void onFieldSave(specialFields.priority!.fieldId, optionId);
                }}
              />
            </>
          )}

          <PropertyLabel label="Assignee" />
          <UserSelector
            users={selectorUsers}
            value={activity.assignee?.id || null}
            disabled={!perms.canAssign}
            onChange={(value) => onFieldSave('assigneeId', typeof value === 'string' ? value : null)}
            placeholder="Unassigned"
          />

          <PropertyLabel label="Reporter" />
          <UserSelector
            users={selectorUsers}
            value={activity.reporter?.id || null}
            disabled={!perms.canEdit}
            onChange={(value) => onFieldSave('reporterId', typeof value === 'string' ? value : null)}
            placeholder={reporterLabel}
            allowClear={false}
          />
        </div>
  );

  const propertiesSection = (
    <section>
      <label style={detailLabelStyle}>Properties</label>
      {propertyFields}
    </section>
  );

  const relationshipsSection = (activity.workspaceId || activity.workspace?.id) ? (
          <ActivityRelationshipsSection
            activityId={activity.id}
            activityKey={activity.key}
            workspaceId={activity.workspaceId || activity.workspace?.id}
            canEdit={perms.canEdit}
            onOpenActivity={
              panelInPlaceNav
                ? (target) => openActivityTarget(target, 'related')
                : undefined
            }
          />
      ) : null;

  const timeEstimateBlock = activity?.id ? (
    <TimeAndEstimatePanel
      activityId={activity.id}
      readOnly={isArchived || !perms.canEdit}
      mobileChrome={presentation === 'mobile'}
      refreshKey={timeRefreshKey}
      schemeLevel={activity.activityTypeLevel ?? null}
      onConfirmPending={() => setEarlyConfirmOpen(true)}
      onLogTime={() => setOpenLogSignal((n) => n + 1)}
    />
  ) : null;

  const datesSection = (
    <>
      <RailGroup title="System Dates">
        <DateValue label="Created" value={activity.createdAt} />
        <DateValue label="Updated" value={activity.updatedAt} />
        <DateValue label="Completed" value={activity.completedAt || activity.completedAtSystem || null} />
      </RailGroup>
      {presentation === 'desktop' ? <Divider /> : null}
      {timeEstimateBlock}
      {presentation === 'desktop' ? <Divider /> : null}
      <RailGroup title="Planning Dates">
        <LocalDateInput
          label="Start Date"
          value={localPlanningDates.startDate || toDateInputValue(activity.startDate)}
          disabled={!perms.canEdit}
          onChange={(value) => void persistPlanningDate('startDate', value)}
        />
        <LocalDateInput
          label="Due Date"
          value={localPlanningDates.dueDate || toDateInputValue(activity.dueDate)}
          disabled={!perms.canEdit}
          onChange={(value) => void persistPlanningDate('dueDate', value)}
        />
        {extraPlanningDateFields.map((field) => (
          <RailScreenField
            key={field.fieldId}
            field={field}
            users={selectorUsers}
            editingField={editingField}
            editValue={editValue}
            onStartEdit={onStartEditField}
            onChangeValue={onChangeFieldValue}
            onFieldSave={onFieldSave}
            onCancelEdit={onCancelEditField}
            readOnly={!perms.canEdit}
          />
        ))}
      </RailGroup>
    </>
  );

  const labelsSection = specialFields.labels ? (
          <RailGroup title="Labels">
            <LabelsSelector
              value={labels}
              suggestions={(specialFields.labels.options || []).map((option) => ({
                id: option.id,
                label: option.label,
                color: option.color,
              }))}
              disabled={!specialFields.labels.isEditable || !perms.canEdit}
              placeholder="Add labels"
              onChange={(next) => {
                void onFieldSave('tags', next);
              }}
            />
          </RailGroup>
      ) : null;

  const additionalSection = additionalPropertyFields.length > 0 ? (
          <RailGroup title="Additional Properties">
            {additionalPropertyFields.map((field) => (
              <RailScreenField
                key={field.fieldId}
                field={field}
                users={selectorUsers}
                editingField={editingField}
                editValue={editValue}
                onStartEdit={onStartEditField}
                onChangeValue={onChangeFieldValue}
                onFieldSave={onFieldSave}
                onCancelEdit={onCancelEditField}
                readOnly={!perms.canEdit}
              />
            ))}
          </RailGroup>
      ) : null;

  const rail = (
    <div style={railStackStyle}>
      {propertiesSection}
      {relationshipsSection ? <><Divider />{relationshipsSection}</> : null}
      <Divider />
      {datesSection}
      {labelsSection ? <><Divider />{labelsSection}</> : null}
      {additionalSection ? <><Divider />{additionalSection}</> : null}
    </div>
  );

  const descriptionSection = (
    <section style={sectionStyle}>
      <label style={detailLabelStyle}>
        Description
        {saveStatus && (
          <span style={{ ...saveStatusStyle, color: saveStatus === 'Saved' ? '#10B981' : saveStatus === 'Saving...' ? '#667085' : '#EF4444' }}>
            {saveStatus}
          </span>
        )}
      </label>
      <ActivityDescriptionField
        activityId={activity.id}
        description={description}
        canEdit={effectiveCanEditDescription}
        saveStatus={saveStatus}
        onSave={onSaveDescription}
        onDirtyChange={onDescriptionDirtyChange}
      />
    </section>
  );

  const commentsSection = (
    <section id="activity-comments" style={sectionStyle}>
      <label style={detailLabelStyle}>Comments</label>
      <ActivityCommentsSection
        activityId={activity.id}
        submitLabel={presentation === 'mobile' ? 'Send' : 'Add Comment'}
        controller={sharedComments}
        highlightId={highlightedCommentId}
        canCompose={perms.canComment}
        onRequestCompose={presentation === 'mobile' ? () => setQuickCommentOpen(true) : undefined}
        serviceDesk={activity.serviceDesk ? {
          workspaceId: activity.workspaceId || activity.workspace?.id || '',
          portalId: activity.serviceDesk.portalId,
          ref: activity.serviceDesk.ref,
        } : undefined}
      />
    </section>
  );

  const attachmentsSection = (
    <section style={sectionStyle}>
      <ActivityAttachmentsSection activityId={activity.id} allowUpload={perms.canAttach} />
    </section>
  );

  const mobileBody = (
    <>
      <div style={{ marginBottom: 24 }}>{summaryNode}</div>
      {descriptionSection}
      <section style={sectionStyle}>
        <label style={detailLabelStyle}>Properties</label>
        <div style={{ ...detailCardStyle, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {propertyFields}
          {labelsSection}
          {additionalSection}
          {datesSection}
        </div>
      </section>
      {commentsSection}
      {worklogsSectionEarly}
      {attachmentsSection}
      {childrenSection}
      {relationshipsSection ? <section style={sectionStyle}>{relationshipsSection}</section> : null}
      <StatusHistorySection items={statusHistory} style={sectionStyle} />
      {activityHistorySection}
    </>
  );

  const sendQuickComment = async (body: string) => {
    try {
      setQuickCommentError(null);
      const created = await sharedComments.createComment(body);
      setQuickCommentOpen(false);
      setHighlightedCommentId(created?.id ?? sharedComments.comments[0]?.id ?? null);
    } catch (error) {
      setQuickCommentError(error instanceof Error ? error.message : 'Failed to create comment');
      throw error;
    }
  };

  return (
    <>
      <ActivityDetailShell
        surface={surface}
        presentation={presentation}
        header={presentation === 'mobile' ? mobileHeader : header}
        main={presentation === 'mobile' ? mobileBody : main}
        rail={presentation === 'mobile' ? null : rail}
      />
      {presentation === 'mobile' && !isArchived && perms.canComment ? (
        <>
          <MobileActivityQuickCommentFab onClick={() => setQuickCommentOpen(true)} />
          <MobileActivityQuickCommentSheet
            open={quickCommentOpen}
            activityId={activity.id}
            sending={sharedComments.mutating}
            error={quickCommentError}
            onClose={() => setQuickCommentOpen(false)}
            onSend={sendQuickComment}
          />
        </>
      ) : null}
      {perms.canLogTime ? (
        <DoneTimeConfirmModal
          open={earlyConfirmOpen}
          onClose={() => setEarlyConfirmOpen(false)}
          activityId={activity.id}
          activityKey={activity.key || activity.id}
          activityName={activity.summary || ''}
          summary={timeSummary}
          keepSessionOpen
          dismissCancels
          onConfirmed={() => {
            setEarlyConfirmOpen(false);
            setTimeRefreshKey((n) => n + 1);
          }}
          onNoTimeNeeded={() => {
            setEarlyConfirmOpen(false);
            setTimeRefreshKey((n) => n + 1);
          }}
        />
      ) : null}
      <LinkSubworkspaceChildrenModal
        isOpen={isLinkChildOpen}
        leafActivityId={activity.id}
        leafKey={activity.key}
        onClose={() => setIsLinkChildOpen(false)}
        onLinked={(linked) => {
          setChildActivities((prev) => {
            const byId = new Map(prev.map((c) => [c.id, c]));
            for (const row of linked) {
              byId.set(row.id, {
                ...row,
                id: row.id,
                key: row.key,
                summary: row.summary,
                workspaceId: row.workspaceId,
                activityType: row.activityType,
              });
            }
            // Newest links first — same as create-child prepend
            const linkedIds = new Set(linked.map((r) => r.id));
            const fresh = linked.map((r) => byId.get(r.id)).filter(Boolean);
            const rest = prev.filter((c) => !linkedIds.has(c.id));
            return [...fresh, ...rest];
          });
          setTimeRefreshKey((n) => n + 1);
          const n = linked.length;
          showToast({
            variant: 'green',
            message: n === 1 ? 'Child added' : `${n} children added`,
            icon: { name: 'Link' },
          });
        }}
      />
      <ActivityMoveModal
        open={Boolean(childMoveTarget?.activityId)}
        activityIds={childMoveTarget?.activityId ? [childMoveTarget.activityId] : []}
        preferredWorkspaceId={
          activity.workspaceId || activity.workspace?.id || null
        }
        preferredActivityTypeId={childMoveTarget?.preferredActivityTypeId || null}
        preferredParent={
          activity.id
            ? {
                id: activity.id,
                key: activity.key,
                summary: activity.summary,
                activityType: activity.activityType
                  ? {
                      key: activity.activityType.key,
                      name: activity.activityType.name,
                      icon: activity.activityType.icon,
                      color: activity.activityType.color,
                    }
                  : null,
              }
            : null
        }
        hierarchy={{
          hasParent: true,
          childCount: 0,
        }}
        onClose={() => setChildMoveTarget(null)}
        onMoved={(result) => {
          const parentWs = activity.workspaceId || activity.workspace?.id;
          const leftIds = new Set(
            (result.moved || []).filter((m) => m.workspaceId !== parentWs).map((m) => m.id),
          );
          if (leftIds.size > 0) {
            setChildActivities((prev) => prev.filter((c) => !leftIds.has(c.id)));
          }
          // Same-workspace type/status change — refresh children payload
          const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
          const token = localStorage.getItem('token');
          void fetch(`${base}/api/activities/${activity.id}`, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              if (Array.isArray(data?.children)) setChildActivities(data.children);
            })
            .catch(() => undefined);
          setChildMoveTarget(null);
          setTimeRefreshKey((n) => n + 1);
        }}
      />
    </>
  );
}

function StatusHistorySection({
  items,
  style = detailSectionStyle,
}: {
  items: Array<{ status: string; date: string; by: string; color?: string }>;
  style?: CSSProperties;
}) {
  return (
    <section style={style}>
      <label style={detailLabelStyle}>Status History</label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((item, index) => (
          <div key={`${item.status}-${index}`} style={statusHistoryRowStyle}>
            <StatusLabel statusName={item.status} statusCategory={undefined} color={item.color || null} />
            <span style={{ flex: 1, fontSize: 13, color: '#344054', fontVariantNumeric: 'tabular-nums' }}>{item.date}</span>
            <span style={mutedSmallStyle}>by {item.by}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RailScreenField(props: {
  field: DetailField;
  users: UserSelectorOption[];
  editingField: string | null;
  editValue: any;
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEdit: () => void;
  readOnly?: boolean;
}) {
  return (
    <div>
      <PropertyLabel label={props.field.fieldName} />
      <ActivityFieldRenderer
        field={props.field}
        readOnly={props.readOnly}
        editingField={props.editingField}
        editValue={props.editValue}
        users={props.users}
        onChange={props.onChangeValue}
        onCommit={(value) => {
          void props.onFieldSave(props.field.fieldId, value);
          props.onCancelEdit();
        }}
        onKeyDown={(event, value) => {
          if (event.key === 'Enter') {
            void props.onFieldSave(props.field.fieldId, value);
            props.onCancelEdit();
          }
        }}
        onStartEdit={props.onStartEdit}
      />
    </div>
  );
}

function RailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={railSectionStyle}>
      <div style={railGroupTitleStyle}>{title}</div>
      {children}
    </section>
  );
}

function PropertyLabel({ label }: { label: string }) {
  return <label style={propertyLabelStyle}>{label}</label>;
}

function DateValue({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <PropertyLabel label={label} />
      <div style={dateValueStyle}>
        <Calendar size={15} style={{ color: '#667085' }} />
        <span>{value ? formatDate(value) : '-'}</span>
      </div>
    </div>
  );
}

function LocalDateInput({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <PropertyLabel label={label} />
      <input
        type="date"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        style={planningDateInputStyle}
      />
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: '#EAECF0' }} />;
}

function getSpecialFields(fields: DetailField[]) {
  const normalized = (field: DetailField) => `${field.fieldKey} ${field.fieldName}`.toLowerCase();
  return {
    priority: fields.find((field) => normalized(field).includes('priority')),
    startDate: fields.find((field) => normalized(field).includes('start') && normalized(field).includes('date')),
    dueDate: fields.find((field) => (normalized(field).includes('due') || normalized(field).includes('end')) && normalized(field).includes('date')),
    labels: fields.find(
      (field) =>
        field.fieldKey === 'LABELS' ||
        field.fieldName.trim().toLowerCase() === 'labels' ||
        normalized(field) === 'labels labels',
    ),
  };
}

function getActivityLabels(fields: DetailField[], fallback?: string[], activityTags?: unknown) {
  if (Array.isArray(activityTags)) return activityTags.map(String).filter(Boolean);
  const labelsField = getSpecialFields(fields).labels;
  const raw = labelsField?.value;
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) return raw.split(',').map((item) => item.trim()).filter(Boolean);
  return fallback || [];
}

function statusPayloadLabel(status: unknown): string {
  if (status === null || status === undefined) return 'Status';
  if (typeof status === 'string') return status || 'Status';
  if (typeof status === 'number' || typeof status === 'boolean') return String(status);
  if (typeof status === 'object') {
    const record = status as Record<string, unknown>;
    return String(record.name || record.label || record.key || record.id || 'Status');
  }
  return 'Status';
}

function statusPayloadColor(status: unknown): string | undefined {
  if (status && typeof status === 'object' && 'color' in status) {
    const c = (status as { color?: unknown }).color;
    return typeof c === 'string' ? c : undefined;
  }
  return undefined;
}

function formatDurationInStatus(ms: number): string {
  const safe = Math.max(0, ms);
  const totalMinutes = Math.floor(safe / 60000);
  if (totalMinutes < 1) return '0m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 48) {
    const m = totalMinutes % 60;
    return m > 0 ? `${totalHours}h${m}m` : `${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const h = totalHours % 24;
  return h > 0 ? `${days}d${h}h` : `${days}d`;
}

function formatStatusEnteredWithDuration(enteredAt: string | undefined, durationMs?: number): string {
  if (!enteredAt) return '-';
  const d = new Date(enteredAt);
  if (Number.isNaN(d.getTime())) return enteredAt;
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (durationMs === undefined || durationMs === null || !Number.isFinite(durationMs)) {
    return `${datePart} ${timePart}`;
  }
  return `${datePart} ${timePart}(${formatDurationInStatus(durationMs)})`;
}

function getStatusHistory(activity: any, apiHistory: StatusHistoryItem[]) {
  const history = apiHistory.length > 0 ? apiHistory : activity.statusHistory || activity.statusTransitions || activity.statusEvents;
  if (Array.isArray(history) && history.length > 0) {
    return history.map((item: any) => ({
      status: item.status?.name || statusPayloadLabel(item.status) || item.statusName || item.name || 'Status',
      date: formatStatusEnteredWithDuration(
        item.enteredAt || item.changedAt || item.createdAt || item.date,
        typeof item.durationMs === 'number' ? item.durationMs : undefined,
      ),
      by: userLabel(item.actor || item.changedBy || item.user) || 'System',
      color: item.status?.color || statusPayloadColor(item.status) || item.color,
    }));
  }

  const created = activity.createdAt;
  const updated = activity.updatedAt || activity.createdAt;
  return [
    {
      status: 'Created',
      date: formatStatusEnteredWithDuration(created, undefined),
      by: userLabel(activity.reporter) || 'System',
      color: '#667085',
    },
    {
      status: activity.currentStatus?.name || 'Current',
      date: formatStatusEnteredWithDuration(
        updated,
        created && updated ? new Date(updated).getTime() - new Date(created).getTime() : undefined,
      ),
      by: userLabel(activity.assignee) || userLabel(activity.reporter) || 'System',
      color: activity.currentStatus?.color,
    },
  ];
}

function getActivityHistory(activity: any, assignee: string, reporter: string, apiHistory: ActivityHistoryItem[]) {
  if (apiHistory.length > 0) {
    return apiHistory.map((event) => ({
      id: event.id,
      kind: event.kind || event.type || 'activity',
      user: event.message ? '' : userLabel(event.actor) || event.user || 'Someone',
      text: event.message || event.text || 'updated this activity',
      timestamp: formatLocalDateYmd(event.createdAt || event.timestamp),
    }));
  }

  const base = [
    { id: 'created', kind: 'created', user: reporter, text: 'created this activity', timestamp: formatLocalDateYmd(activity.createdAt) },
    { id: 'assigned', kind: 'assigned', user: reporter, text: `assigned this to ${assignee}`, timestamp: formatLocalDateYmd(activity.createdAt) },
    { id: 'status', kind: 'status_changed', user: assignee, text: `moved status to ${activity.currentStatus?.name || 'current status'}`, timestamp: formatLocalDateYmd(activity.updatedAt || activity.createdAt) },
  ];

  if (activity.key === 'SCOE-1') {
    return [
      ...base,
      { id: 'field-1', kind: 'field_changed', user: 'Alice Johnson', text: 'updated story points', timestamp: '2026-04-24' },
      { id: 'field-2', kind: 'field_changed', user: 'Sarah Williams', text: 'updated due date', timestamp: '2026-04-22' },
      { id: 'status-2', kind: 'status_changed', user: 'John Smith', text: 'moved status to In Progress', timestamp: '2026-04-18' },
    ];
  }

  return base;
}

function userLabel(user: any) {
  if (!user) return '';
  if (typeof user === 'string') return user;
  return user.fullName || user.email || '';
}

function workspaceKey(key: string) {
  return key?.includes('-') ? key.split('-')[0] : 'Activity';
}

function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString();
}

const headerInnerStyle: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 };
const breadcrumbStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, color: '#667085', fontSize: 13, marginBottom: 10, flexWrap: 'wrap' };
const breadcrumbButtonStyle: React.CSSProperties = { border: 'none', background: 'transparent', padding: 0, color: '#667085', fontSize: 13, cursor: 'pointer' };
const typeBadgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, background: '#111827', color: '#fff', fontSize: 12, fontWeight: 500 };
const titleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  marginTop: 4,
};
const titleStyle: React.CSSProperties = {
  fontSize: 20,
  lineHeight: 1.35,
  fontWeight: 600,
  color: '#111827',
  margin: 0,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
const titlePenButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  flexShrink: 0,
};
const titleInputStyle: React.CSSProperties = {
  fontSize: 20,
  lineHeight: 1.35,
  fontWeight: 600,
  border: '1px solid #3B82F6',
  borderRadius: 4,
  padding: '4px 8px',
  outline: 'none',
  width: '100%',
  minWidth: 0,
  color: '#111827',
};
const saveStatusStyle: React.CSSProperties = { fontSize: 12, marginLeft: 8 };
const textareaStyle: React.CSSProperties = { width: '100%', minHeight: 100, padding: 12, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, color: '#344054', lineHeight: 1.6, fontFamily: 'inherit', resize: 'vertical', whiteSpace: 'pre-wrap' };
const statusHistoryRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 12, border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)' };
const statusBadgeStyle: React.CSSProperties = { minWidth: 100, textAlign: 'center', padding: '4px 10px', border: '1px solid #EAECF0', borderRadius: 999, fontSize: 12, fontWeight: 500 };
const historyListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
const historyItemStyle: React.CSSProperties = { display: 'flex', gap: 12 };
const historyIconStyle: React.CSSProperties = { width: 32, height: 32, borderRadius: '50%', background: '#F2F4F7', color: '#344054', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
const historyTextStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#344054' };
const mutedSmallStyle: React.CSSProperties = { margin: 0, fontSize: 12, color: '#667085' };
const loadMoreButtonStyle: React.CSSProperties = { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', color: '#344054', cursor: 'pointer', fontSize: 13 };
const childThStyle: React.CSSProperties = { textAlign: 'left', padding: '10px 12px', fontSize: 12, fontWeight: 600, color: '#667085', borderBottom: '1px solid #EAECF0' };
const childTypeThStyle: React.CSSProperties = { width: 1, whiteSpace: 'nowrap', paddingLeft: 12, paddingRight: 8 };
const railStackStyle: React.CSSProperties = { ...detailCardStyle, display: 'flex', flexDirection: 'column', gap: 18 };
const railSectionStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10 };
const railGroupTitleStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: '#667085' };
const planningDateInputStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 38,
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 13,
  fontFamily: 'inherit',
  outline: 'none',
  boxSizing: 'border-box',
};
const propertyLabelStyle: React.CSSProperties = { display: 'block', fontSize: 12, color: '#667085', marginBottom: 4 };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 10px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 13, outline: 'none' };
const dateValueStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' };
const emptyTextStyle: React.CSSProperties = { fontSize: 13, color: '#98A2B3' };
