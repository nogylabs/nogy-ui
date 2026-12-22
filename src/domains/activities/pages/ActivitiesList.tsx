import { activityHref, workspaceHref } from '../../../shared/routing/readable-path';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, ListTodo, Download, Settings2 } from 'lucide-react';
import { archiveActivities } from '../../workspaces/api/archive-api';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailOverlay from '../components/ActivityDetailOverlay';
import { useCloseDetailOnLocationChange } from '../hooks/useCloseDetailOnLocationChange';
import ActivityTable from '../components/ActivityTable';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import {
  postWorkspaceActivitiesExportCsv,
  postWorkspaceActivitySubtreeIds,
  reorderActivities,
  reorderSiblingActivities,
} from '../lib/activity-list-actions';
import {
  isCrossWorkspaceBridgeInsideDrop,
  type RollupBridgeMeta,
} from '../lib/ng606-portfolio-bridge';
import ActivityFiltersBar from '../components/ActivityFiltersBar';
import CreateActivityModal from '../components/CreateActivityModal';
import MobileActivityCreateFab from '../components/MobileActivityCreateFab';
import MobileActivityList from '../components/MobileActivityList';
import MobileActivityToolbar from '../components/MobileActivityToolbar';
import MobileActivityFilterSheet from '../components/MobileActivityFilterSheet';
import MobileActivityActionsSheet from '../components/MobileActivityActionsSheet';
import type { MobileActivityCardModel } from '../components/mobileActivityCardModel';
import { useSearchUrlState } from '../components/search/useSearchUrlState';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import type { StatusTagOption } from '../../../shared/components/StatusTagSelector';
import type { ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ActivityActionsDropdown from '../components/ActivityActionsDropdown';
import ActivityCloneModal from '../components/ActivityCloneModal';
import ActivityMoveModal from '../components/ActivityMoveModal';
import { showToast } from '../../../shared/components/toast';
import { NgLoading } from '../../../shared/loading';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';
import { deriveActivityPermissions } from '../../../shared/capabilities/activity-permissions';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY, MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { useActivityUpdatedSync } from '../hooks/useActivityUpdatedSync';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import { STANDARD_ACTIVITY_TABLE_COLUMNS } from '../lib/activityTableColumns';

import { fetchBoardToolbarFilterOptions } from '../../boards/shared/board-toolbar-filter-options';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

type Activity = {
  id: string;
  key: string;
  summary: string;
  createdAt?: string;
  description?: string | null;
  rank?: string | null;
  parentId?: string | null;
  parent?: { id?: string; key?: string; summary?: string | null } | null;
  priority?: { key: string; label: string; color: string | null } | null;
  activityTypeLevel?: number | null;
  /** Hierarchy rendering helpers (computed client-side) */
  treeDepth?: number;
  treeHasChildren?: boolean;
  treeExpanded?: boolean;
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
  lastActivityAt?: string | null;
  lastActivityType?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  tags?: unknown;
  priorityOption?: { id: string; name: string; color?: string | null; key?: string } | null;
  columnValues?: Record<string, string>;
  /** NG-606 portfolio rollup — workspace that owns this row (for lazy children API). */
  rollupSourceWorkspaceId?: string;
};

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

export default function ActivitiesList() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  const { caps, loading: capsLoading } = useWorkspaceCapabilities(workspaceId);
  const listPermissions = useMemo(
    () =>
      deriveActivityPermissions(capsLoading ? undefined : caps, {
        workspaceArchived: caps?.lifecycleStatus === 'ARCHIVED',
      }),
    [caps, capsLoading],
  );
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state: filterUrl, update: updateFilterUrl } = useSearchUrlState();

  function csv(values: string[]) {
    return values.filter(Boolean).join(',');
  }

  function parseCsv(raw: string | null) {
    return (raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [workspaceType, setWorkspaceType] = useState<string | null>(null);
  const [rollupBridge, setRollupBridge] = useState<RollupBridgeMeta | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [filterUsers, setFilterUsers] = useState<UserSelectorOption[]>([]);
  const [filterTypes, setFilterTypes] = useState<ActivityTypeTagOption[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<StatusTagOption[]>([]);
  const [filterWorkspaces, setFilterWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [filterPriorities, setFilterPriorities] = useState<
    Array<{ id: string; key?: string; name: string; color?: string | null }>
  >([]);
  const [filterLabelOptions, setFilterLabelOptions] = useState<string[]>([]);
  const [filterFields, setFilterFields] = useState<
    Array<{
      id: string;
      key: string;
      name: string;
      type: string;
      isSystem?: boolean;
      options?: Array<{ id: string; key: string; label: string; color?: string | null }>;
    }>
  >([]);
  const [workspaceName, setWorkspaceName] = useState('');
  const [moveActivityIds, setMoveActivityIds] = useState<string[]>([]);
  const [moveHierarchy, setMoveHierarchy] = useState<{ hasParent: boolean; childCount: number } | null>(null);

  const {
    q,
    assigneeIds,
    reporterIds,
    typeKeys,
    statusKeys,
    statusCategories,
    workspaceIds: filterWorkspaceIds,
    duePreset,
    priorityIds,
    labels,
    moreFields,
    ff,
  } = filterUrl;

  const baseApi = getRuntimeApiBase();

  useEffect(() => {
    if (!workspaceId) return;
    const token = localStorage.getItem('token');
    const headers: HeadersInit | undefined = token ? { Authorization: `Bearer ${token}` } : undefined;
    fetch(`${baseApi}/api/workspaces/${workspaceId}`, { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setWorkspaceType(data?.type ?? null);
        setWorkspaceName(data?.name || '');
      })
      .catch(() => setWorkspaceType(null));
  }, [baseApi, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const run = async () => {
      setOptionsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const headers: HeadersInit | undefined = token ? { Authorization: `Bearer ${token}` } : undefined;
        const [{ users, types, statuses }, optionsRes] = await Promise.all([
          fetchBoardToolbarFilterOptions(baseApi, workspaceId, token),
          fetch(`${baseApi}/api/search/options`, { credentials: 'include', headers }),
        ]);
        setFilterUsers(users);
        setFilterTypes(types);
        setFilterStatuses(statuses);
        if (optionsRes.ok) {
          const data = (await optionsRes.json()) as {
            workspaces?: WorkspaceSelectorOption[];
            priorities?: Array<{ id: string; key?: string; name: string; color?: string | null }>;
            labels?: string[];
            filterFields?: Array<{
              id: string;
              key: string;
              name: string;
              type: string;
              isSystem?: boolean;
              options?: Array<{ id: string; key: string; label: string; color?: string | null }>;
            }>;
          };
          setFilterWorkspaces(Array.isArray(data.workspaces) ? data.workspaces : []);
          setFilterPriorities(Array.isArray(data.priorities) ? data.priorities : []);
          setFilterLabelOptions(Array.isArray(data.labels) ? data.labels : []);
          setFilterFields(Array.isArray(data.filterFields) ? data.filterFields : []);
        } else {
          setFilterWorkspaces([]);
          setFilterPriorities([]);
          setFilterLabelOptions([]);
          setFilterFields([]);
        }
      } catch (e) {
        console.error(e);
        setFilterUsers([]);
        setFilterTypes([]);
        setFilterStatuses([]);
        setFilterWorkspaces([]);
        setFilterPriorities([]);
        setFilterLabelOptions([]);
        setFilterFields([]);
        setWorkspaceName('');
      } finally {
        setOptionsLoading(false);
      }
    };
    void run();
  }, [baseApi, workspaceId]);

  const [listLoading, setListLoading] = useState(true);
  const [fetchAttempted, setFetchAttempted] = useState(false);
  /** NG-113: one server page of roots (hierarchy) or flat rows (search). */
  const [rootRows, setRootRows] = useState<Activity[]>([]);
  /** NG-113: lazy-loaded direct children per expanded parent id. */
  const [lazyChildrenByParentId, setLazyChildrenByParentId] = useState<Map<string, Activity[]>>(() => new Map());
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit] = useState(50);
  const hierarchyDisabled = Boolean(q?.trim());

  const mergedActivities = useMemo(() => {
    const byId = new Map<string, Activity>();
    for (const r of rootRows) byId.set(r.id, r);
    for (const arr of lazyChildrenByParentId.values()) {
      for (const c of arr) byId.set(c.id, c);
    }
    return [...byId.values()];
  }, [rootRows, lazyChildrenByParentId]);

  const [hasScheme, setHasScheme] = useState(true);
  const [highlightedActivityId, setHighlightedActivityId] = useState<string | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [selectedActivities, setSelectedActivities] = useState<Set<string>>(new Set());
  const [draggedActivityId, setDraggedActivityId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{ targetId: string; mode: 'before' | 'after' | 'inside' } | null>(null);
  const dropIndicatorRef = useRef(dropIndicator);
  dropIndicatorRef.current = dropIndicator;
  const [cloneActivityId, setCloneActivityId] = useState<string | null>(null);
  const [archiveActivityId, setArchiveActivityId] = useState<string | null>(null);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [bulkArchiveOpen, setBulkArchiveOpen] = useState(false);
  const [cloneSummary, setCloneSummary] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [archiveLoading, setArchiveLoading] = useState(false);
  const archiveModalOpen = Boolean(archiveActivityId || bulkArchiveOpen);
  const archiveTargetIds = useMemo(
    () =>
      bulkArchiveOpen
        ? [...selectedActivities]
        : archiveActivityId
          ? [archiveActivityId]
          : [],
    [bulkArchiveOpen, selectedActivities, archiveActivityId],
  );
  const { warningBullets: archiveWarningBullets, loading: archiveImpactLoading } =
    useActivityArchiveImpact(archiveTargetIds, {
      workspaceId: workspaceId ?? undefined,
      enabled: archiveModalOpen && archiveTargetIds.length > 0,
    });
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const useOverlayPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const closeDetail = useCallback(() => {
    setSelectedActivityId(null);
    setExpandedActivityId(null);
  }, []);
  useCloseDetailOnLocationChange(closeDetail);

  const [feedCursor, setFeedCursor] = useState<string | null>(null);
  const [mobileNextCursor, setMobileNextCursor] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [actionActivity, setActionActivity] = useState<MobileActivityCardModel | null>(null);
  const [newActivityAvailable, setNewActivityAvailable] = useState(false);
  const appendFeedRef = useRef(false);

  // NG-095 Critical 4: filters or workspace change clears selection (not pagination offset).
  // Clear rows so mobile category/filter nav shows skeleton fragments (not stale cards + circle).
  useEffect(() => {
    setSelectedActivities(new Set());
    setOffset(0);
    setFeedCursor(null);
    appendFeedRef.current = false;
    setSelecting(false);
    setRootRows([]);
    setMobileNextCursor(null);
    setListLoading(true);
  }, [workspaceId, q, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories]);

  useEffect(() => {
    setFetchAttempted(false);
    setRootRows([]);
    setLazyChildrenByParentId(new Map());
  }, [workspaceId]);

  const debounceActivitiesRef = useRef<number | null>(null);
  const prevWorkspaceForFetch = useRef<string | undefined>(undefined);
  /** Always latest fetch — avoids NGB-103 stale closure dropping portfolioRollup after parent save. */
  const fetchActivitiesRef = useRef<(opts?: { silent?: boolean }) => Promise<void>>(async () => {});

  const lazyChildrenRef = useRef(lazyChildrenByParentId);
  lazyChildrenRef.current = lazyChildrenByParentId;

  useEffect(() => {
    if (!workspaceId) return;
    if (debounceActivitiesRef.current) window.clearTimeout(debounceActivitiesRef.current);
    const wsChanged = prevWorkspaceForFetch.current !== workspaceId;
    prevWorkspaceForFetch.current = workspaceId;

    const run = () => {
      void fetchActivities();
      void fetchPreferences();
      void fetchFieldScheme();
    };

    if (wsChanged) {
      run();
      return;
    }
    debounceActivitiesRef.current = window.setTimeout(run, 300);
    return () => {
      if (debounceActivitiesRef.current) window.clearTimeout(debounceActivitiesRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, workspaceType, q, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, offset, searchParams, isMobileShell, feedCursor]);

  const prevHighlightParamRef = useRef<string | null>(null);
  useEffect(() => {
    const highlightId = searchParams.get('highlight');
    if (highlightId && highlightId !== prevHighlightParamRef.current) {
      prevHighlightParamRef.current = highlightId;
      setHighlightedActivityId(highlightId);
      setTimeout(() => {
        setSearchParams({});
      }, 500);
    }
    if (!highlightId) {
      prevHighlightParamRef.current = null;
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (highlightedActivityId) {
      const timeout = setTimeout(() => {
        setHighlightedActivityId(null);
      }, 5000);

      return () => clearTimeout(timeout);
    }
  }, [highlightedActivityId]);

  /** NG-112 / NG-113: expand ancestors so highlighted child row is visible (lazy hierarchy). */
  useEffect(() => {
    if (!highlightedActivityId || hierarchyDisabled || !workspaceId || rootRows.length === 0) return;
    let cancelled = false;
    void (async () => {
      const token = localStorage.getItem('token');
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const ancestors: string[] = [];
      let cur = highlightedActivityId;
      for (let i = 0; i < 30; i++) {
        const res = await fetch(`${baseApi}/api/activities/${cur}`, { credentials: 'include', headers });
        if (!res.ok || cancelled) return;
        const d = (await res.json()) as { parentId?: string | null; workspaceId?: string };
        if (
          d.workspaceId &&
          workspaceType !== 'PORTFOLIO' &&
          d.workspaceId !== workspaceId
        ) {
          return;
        }
        if (!d.parentId) break;
        ancestors.push(d.parentId);
        cur = d.parentId;
      }
      if (cancelled || ancestors.length === 0) return;
      const expandIds = [...ancestors].reverse();
      const map = new Map(lazyChildrenRef.current);
      for (const pid of expandIds) {
        if (map.has(pid)) continue;
        const rollupQs =
          workspaceType === 'PORTFOLIO' ? '?scope=portfolioRollup' : '';
        const res = await fetch(
          `${baseApi}/api/workspaces/${workspaceId}/activities/${pid}/children${rollupQs}`,
          {
            credentials: 'include',
            headers,
          },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: Activity[] };
        map.set(pid, Array.isArray(data.items) ? data.items : []);
      }
      if (cancelled) return;
      setLazyChildrenByParentId(map);
      setExpandedIds((prev) => {
        const next = new Set(prev);
        expandIds.forEach((id) => next.add(id));
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [highlightedActivityId, hierarchyDisabled, workspaceId, baseApi, rootRows]);

  const fetchActivities = async (opts?: { silent?: boolean }) => {
    if (!workspaceId) return;
    if (!opts?.silent) setListLoading(true);
    try {
      const token = localStorage.getItem('token');
      const headers: HeadersInit | undefined = token ? { Authorization: `Bearer ${token}` } : undefined;

      const schemesRes = await fetch(`${baseApi}/api/workspaces/${workspaceId}/schemes`, {
        credentials: 'include',
        headers,
      });

      if (schemesRes.ok) {
        const schemesData = await schemesRes.json();
        setHasScheme(!!schemesData.screenScheme);
      }

      const listMode = isMobileShell || hierarchyDisabled ? 'flat' : 'roots';
      let pageOffset = offset;
      const highlightInUrl = searchParams.get('highlight');

      if (listMode === 'roots' && highlightInUrl) {
        const alignQs = new URLSearchParams();
        alignQs.set('activityId', highlightInUrl);
        alignQs.set('limit', String(limit));
        if (assigneeIds) alignQs.set('assigneeIds', assigneeIds);
        if (reporterIds) alignQs.set('reporterIds', reporterIds);
        if (typeKeys) alignQs.set('typeKeys', typeKeys);
        if (statusKeys) alignQs.set('statusKeys', statusKeys);
        if (statusCategories) alignQs.set('statusCategories', statusCategories);
        const ar = await fetch(
          `${baseApi}/api/workspaces/${workspaceId}/activities/highlight-offset?${alignQs.toString()}`,
          { credentials: 'include', headers },
        );
        if (ar.ok) {
          const jo = (await ar.json()) as { offset?: number };
          if (typeof jo.offset === 'number' && jo.offset !== pageOffset) {
            pageOffset = jo.offset;
            setOffset(jo.offset);
          }
        }
      }

      const qs = new URLSearchParams();
      qs.set('listMode', listMode);
      qs.set('limit', String(limit));
      qs.set('offset', String(pageOffset));
      if (q) qs.set('q', q);
      if (assigneeIds) qs.set('assigneeIds', assigneeIds);
      if (reporterIds) qs.set('reporterIds', reporterIds);
      if (typeKeys) qs.set('typeKeys', typeKeys);
      if (statusKeys) qs.set('statusKeys', statusKeys);
      if (statusCategories) qs.set('statusCategories', statusCategories);
      if (workspaceType === 'PORTFOLIO' && !q?.trim() && !isMobileShell) {
        qs.set('scope', 'portfolioRollup');
      }
      const append = isMobileShell && appendFeedRef.current && Boolean(feedCursor);
      if (append) appendFeedRef.current = false;
      if (isMobileShell) {
        qs.set('sort', 'lastActivity:desc');
        qs.set('limit', '20');
        qs.set('offset', '0');
        if (append && feedCursor) qs.set('cursor', feedCursor);
      }

      const response = await fetch(`${baseApi}/api/workspaces/${workspaceId}/activities?${qs.toString()}`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch activities');

      const data = (await response.json()) as {
        items?: Activity[];
        activities?: Activity[];
        total?: number;
        nextCursor?: string | null;
        rollupBridge?: RollupBridgeMeta | null;
      };
      const items = data.items ?? data.activities ?? [];
      const incoming = Array.isArray(items) ? items : [];
      if (append) {
        setRootRows((prev) => {
          const seen = new Set(prev.map((row) => row.id));
          return [...prev, ...incoming.filter((row) => !seen.has(row.id))];
        });
      } else {
        setRootRows(incoming);
      }
      setMobileNextCursor(data.nextCursor ?? null);
      setRollupBridge(data.rollupBridge ?? null);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      if (!opts?.silent) {
        setLazyChildrenByParentId(new Map());
        setExpandedIds(new Set());
      }
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    } finally {
      if (!opts?.silent) setListLoading(false);
      setFetchAttempted(true);
    }
  };
  fetchActivitiesRef.current = fetchActivities;

  const refreshLazyChildrenForParents = useCallback(
    async (parentIds: Iterable<string>, expandedSnapshot: Set<string>) => {
      if (!workspaceId || hierarchyDisabled) return;
      const ids = [...new Set(parentIds)].filter((id) => expandedSnapshot.has(id));
      if (ids.length === 0) return;

      const token = localStorage.getItem('token');
      const rollupQs = workspaceType === 'PORTFOLIO' ? '?scope=portfolioRollup' : '';
      const headers: HeadersInit | undefined = token ? { Authorization: `Bearer ${token}` } : undefined;

      const entries = await Promise.all(
        ids.map(async (parentId) => {
          try {
            const res = await fetch(
              `${baseApi}/api/workspaces/${workspaceId}/activities/${parentId}/children${rollupQs}`,
              { credentials: 'include', headers },
            );
            if (!res.ok) return null;
            const data = (await res.json()) as { items?: Activity[] };
            const items = Array.isArray(data.items) ? data.items : [];
            return [parentId, items] as const;
          } catch (e) {
            console.error('Failed to refresh child activities:', e);
            return null;
          }
        }),
      );

      setLazyChildrenByParentId((prev) => {
        const next = new Map(prev);
        for (const entry of entries) {
          if (entry) next.set(entry[0], entry[1]);
        }
        return next;
      });
    },
    [workspaceId, hierarchyDisabled, workspaceType, baseApi],
  );

  // NG-765 / NGB-103: call via ref so silent refresh always sees current workspaceType (PORTFOLIO → portfolioRollup).
  const refreshFromDetailPanel = useCallback(() => {
    if (isMobileShell) {
      setNewActivityAvailable(true);
      return;
    }
    void fetchActivitiesRef.current({ silent: true });
  }, [isMobileShell]);

  useActivityUpdatedSync(refreshFromDetailPanel);

  const fetchPreferences = async () => {
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`${baseApi}/api/workspaces/${workspaceId}/preferences`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (response.ok) {
        const prefs = await response.json();
        if (prefs.activities_column_order) {
          setColumnOrder(prefs.activities_column_order);
        }
        if (prefs.activities_field_selection) {
          setSelectedFields(prefs.activities_field_selection);
        }
      }
    } catch (error) {
      console.error('Failed to fetch preferences:', error);
    }
  };

  const fetchFieldScheme = async () => {
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`${baseApi}/api/workspaces/${workspaceId}/field-scheme`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });

      if (response.ok) {
        const data = await response.json();
        setAvailableFields(data.fields || []);
        
        if (!selectedFields.length && data.fields) {
          const defaultFields = [...STANDARD_ACTIVITY_TABLE_COLUMNS, 'Created'];
          const fieldKeys = data.fields.map((f: FieldDefinition) => f.key);
          setSelectedFields(defaultFields.filter((f) => fieldKeys.includes(f) || defaultFields.includes(f as any)));
        }
      }
    } catch (error) {
      console.error('Failed to fetch field scheme:', error);
    }
  };

  const savePreferences = async (preferenceType: string, preferenceValue: any) => {
    try {
      const token = localStorage.getItem('token');

      await fetch(`${baseApi}/api/workspaces/${workspaceId}/preferences`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ preferenceType, preferenceValue }),
      });
    } catch (error) {
      console.error('Failed to save preferences:', error);
    }
  };

  const handleDragStart = (e: React.DragEvent, activityId: string) => {
    setDraggedActivityId(activityId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetActivityId: string) => {
    e.preventDefault();

    if (!listPermissions.canEdit) {
      setDraggedActivityId(null);
      setDropIndicator(null);
      return;
    }
    
    if (!draggedActivityId || draggedActivityId === targetActivityId) {
      setDraggedActivityId(null);
      setDropIndicator(null);
      return;
    }

    const expandedBefore = new Set(expandedIds);

    try {
      const indicator = dropIndicatorRef.current;
      const mode = indicator?.targetId === targetActivityId ? indicator.mode : 'before';

      const dragged = mergedActivities.find(a => a.id === draggedActivityId);
      const target = mergedActivities.find(a => a.id === targetActivityId);
      const sourceParentId = dragged?.parentId ?? null;
      const destinationParentId =
        mode === 'inside' ? targetActivityId : (target?.parentId ?? null);
      const draggedLevel = dragged?.activityTypeLevel ?? null;
      const targetLevel = target?.activityTypeLevel ?? null;

      const draggedWs = dragged?.rollupSourceWorkspaceId ?? workspaceId!;
      const targetWs = target?.rollupSourceWorkspaceId ?? workspaceId!;

      const crossInside = isCrossWorkspaceBridgeInsideDrop({
        mode,
        draggedWorkspaceId: draggedWs,
        targetWorkspaceId: targetWs,
        draggedLevel,
        targetLevel,
        bridge: rollupBridge,
      });

      const isAllowed = (() => {
        if (!dragged || !target) return false;
        if (draggedLevel == null || targetLevel == null) return false;
        if (crossInside) return true;
        if (draggedWs !== targetWs) return false;
        if (mode === 'inside') return targetLevel === draggedLevel + 1;
        if ((target.parentId ?? null) === null) return true;
        return (
          draggedLevel === targetLevel &&
          (dragged.parentId ?? null) === (target.parentId ?? null)
        );
      })();

      if (!isAllowed) {
        showToast({
          variant: 'yellow',
          message: crossInside
            ? 'Move blocked: invalid portfolio ↔ development link.'
            : 'Move blocked: drop inside a parent exactly one level above, reorder within the same sibling set, or link development root to portfolio leaf (portfolio rollup view).',
        });
        setDraggedActivityId(null);
        setDropIndicator(null);
        return;
      }

      const parentIdForReorder = mode === 'inside' ? targetActivityId : (target?.parentId ?? null);
      if (mode === 'inside') {
        const updatedDragged = { ...dragged!, parentId: targetActivityId };
        const oldParentId = dragged?.parentId ?? null;
        if (oldParentId === null) {
          setRootRows((prev) => prev.filter((a) => a.id !== draggedActivityId));
        } else {
          setLazyChildrenByParentId((prev) => {
            const next = new Map(prev);
            const children = next.get(oldParentId);
            if (children) next.set(oldParentId, children.filter((c) => c.id !== draggedActivityId));
            return next;
          });
        }
        if (expandedBefore.has(targetActivityId)) {
          setLazyChildrenByParentId((prev) => {
            const next = new Map(prev);
            const children = [...(next.get(targetActivityId) || []).filter((c) => c.id !== draggedActivityId), updatedDragged];
            next.set(targetActivityId, children);
            return next;
          });
        }
      } else if (parentIdForReorder === null) {
        setRootRows((prev) => reorderSiblingActivities(prev, draggedActivityId, targetActivityId, mode));
      } else {
        setLazyChildrenByParentId((prev) => {
          const next = new Map(prev);
          const children = next.get(parentIdForReorder);
          if (!children) return prev;
          next.set(parentIdForReorder, reorderSiblingActivities(children, draggedActivityId, targetActivityId, mode));
          return next;
        });
      }

      await reorderActivities(
        workspaceId!,
        visibleActivities,
        draggedActivityId,
        targetActivityId,
        mode,
      );
      setDraggedActivityId(null);
      setDropIndicator(null);

      await fetchActivities({ silent: true });

      const parentsToRefresh: string[] = [];
      if (sourceParentId && expandedBefore.has(sourceParentId)) parentsToRefresh.push(sourceParentId);
      if (destinationParentId && expandedBefore.has(destinationParentId)) {
        parentsToRefresh.push(destinationParentId);
      }
      if (mode === 'inside' && expandedBefore.has(targetActivityId)) {
        parentsToRefresh.push(targetActivityId);
      }
      await refreshLazyChildrenForParents(parentsToRefresh, expandedBefore);
    } catch (error) {
      console.error('Failed to reorder activities:', error);
      const message = error instanceof Error ? error.message : 'Failed to reorder activity';
      showToast({ variant: 'red', message });
      await fetchActivities({ silent: true });
      setDraggedActivityId(null);
      setDropIndicator(null);
    }
  };

  const toggleActivitySelection = async (activityId: string, hasChildren?: boolean) => {
    if (!workspaceId) return;
    if (!hasChildren) {
      const newSelection = new Set(selectedActivities);
      if (newSelection.has(activityId)) newSelection.delete(activityId);
      else newSelection.add(activityId);
      setSelectedActivities(newSelection);
      return;
    }
    try {
      const closure = await postWorkspaceActivitySubtreeIds(workspaceId, [activityId]);
      const next = new Set(selectedActivities);
      const removing = next.has(activityId);
      if (removing) closure.forEach((id) => next.delete(id));
      else closure.forEach((id) => next.add(id));
      setSelectedActivities(next);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectAll = async (checked: boolean) => {
    if (!workspaceId) return;
    const rootIds = visibleActivities.map((a) => a.id);
    if (rootIds.length === 0) return;
    try {
      const closure = await postWorkspaceActivitySubtreeIds(workspaceId, rootIds);
      if (checked) {
        const merged = new Set(selectedActivities);
        closure.forEach((id) => merged.add(id));
        setSelectedActivities(merged);
      } else {
        const drop = new Set(closure);
        setSelectedActivities(new Set([...selectedActivities].filter((id) => !drop.has(id))));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleExportSelected = async () => {
    if (!workspaceId || selectedActivities.size === 0) return;
    try {
      await postWorkspaceActivitiesExportCsv(workspaceId, [...selectedActivities]);
    } catch (e) {
      console.error(e);
    }
  };

  const handleFieldSelectionSave = (fields: string[]) => {
    setSelectedFields(fields);
    savePreferences('activities_field_selection', fields);
    setShowSettingsModal(false);
  };

  const handlePrevPage = () => {
    if (offset > 0) {
      setOffset(Math.max(0, offset - limit));
    }
  };

  const handleNextPage = () => {
    if (offset + limit < total) {
      setOffset(offset + limit);
    }
  };

  const defaultColumns = [...STANDARD_ACTIVITY_TABLE_COLUMNS, 'Created'] as string[];
  const displayColumns = selectedFields.length > 0 ? selectedFields : defaultColumns;

  const buildLazyHierarchy = (
    roots: Activity[],
    expanded: Set<string>,
    childMap: Map<string, Activity[]>,
    flatMode: boolean,
  ): Activity[] => {
    if (flatMode) {
      return roots.map((a) => ({
        ...a,
        treeDepth: 0,
        treeHasChildren: false,
        treeExpanded: false,
      }));
    }
    const flatten: Activity[] = [];
    const walk = (node: Activity, depth: number) => {
      const loaded = childMap.get(node.id);
      const hasChildren =
        typeof node.treeHasChildren === 'boolean' ? node.treeHasChildren : (loaded?.length ?? 0) > 0;
      const isExpanded = expanded.has(node.id);
      flatten.push({
        ...node,
        treeDepth: depth,
        treeHasChildren: hasChildren,
        treeExpanded: isExpanded,
      });
      if (hasChildren && isExpanded && loaded?.length) {
        loaded.forEach((c) => walk(c, depth + 1));
      }
    };
    roots.forEach((r) => walk(r, 0));
    return flatten;
  };

  const hierarchyActivities = useMemo(
    () => buildLazyHierarchy(rootRows, expandedIds, lazyChildrenByParentId, hierarchyDisabled),
    [rootRows, expandedIds, lazyChildrenByParentId, hierarchyDisabled, rollupBridge, workspaceType, workspaceId],
  );
  const visibleActivities = hierarchyActivities;
  const startIndex = rootRows.length === 0 ? 0 : offset + 1;
  const endIndex = offset + rootRows.length;

  useEffect(() => {
    if (total > 0 && offset >= total) {
      setOffset(Math.max(0, Math.floor((total - 1) / limit) * limit));
    }
  }, [total, offset, limit]);

  const visibleRowIds = useMemo(() => visibleActivities.map((a) => a.id), [visibleActivities]);
  const selectAllChecked =
    visibleRowIds.length > 0 && visibleRowIds.every((id) => selectedActivities.has(id));
  const selectAllIndeterminate =
    visibleRowIds.some((id) => selectedActivities.has(id)) && !selectAllChecked;

  if (fetchAttempted && !hasScheme) {
    return (
      <div style={containerStyle}>
        <div style={emptyStateStyle}>
          <AlertCircle size={48} style={{ color: '#F59E0B', marginBottom: 16 }} />
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: '#111827' }}>
            Configure Activity Settings First
          </h3>
          <p style={{ color: '#667085', marginBottom: 16, fontSize: 14 }}>
            This workspace needs a Screen Scheme configured before activities can be created.
          </p>
          <button
            onClick={() => navigate(`${workspacePath}/settings`)}
            style={configureBtnStyle}
          >
            Go to Settings
          </button>
        </div>
      </div>
    );
  }

  const toggleTreeExpand = async (activityId: string) => {
    if (hierarchyDisabled) return;
    if (expandedIds.has(activityId)) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.delete(activityId);
        return next;
      });
      return;
    }
    if (!workspaceId) return;
    try {
      if (!lazyChildrenByParentId.has(activityId)) {
        const token = localStorage.getItem('token');
        const rollupQs =
          workspaceType === 'PORTFOLIO' ? '?scope=portfolioRollup' : '';
        const res = await fetch(
          `${baseApi}/api/workspaces/${workspaceId}/activities/${activityId}/children${rollupQs}`,
          {
            credentials: 'include',
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          },
        );
        if (!res.ok) throw new Error('children fetch failed');
        const data = (await res.json()) as { items?: Activity[] };
        const items = Array.isArray(data.items) ? data.items : [];
        setLazyChildrenByParentId((prev) => new Map(prev).set(activityId, items));
      }
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(activityId);
        return next;
      });
    } catch (e) {
      console.error(e);
      showToast({ variant: 'red', message: 'Failed to load child activities' });
    }
  };

  const detailActivityId = selectedActivityId || expandedActivityId;
  const showDetail = Boolean(detailActivityId);

  const openCloneForActivity = (id: string) => {
    const a = mergedActivities.find((x) => x.id === id);
    setCloneActivityId(id);
    setCloneSummary(a ? `${a.summary} (clone)` : '');
    setCloneDescription(a?.description || '');
  };

  const openMoveForActivities = (ids: string[]) => {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return;
    const source = mergedActivities.filter((a) => unique.includes(a.id));
    setMoveActivityIds(unique);
    setMoveHierarchy({
      hasParent: source.some((a) => Boolean(a.parent?.key || a.parent?.id || a.parentId)),
      childCount: source.filter((a) => a.treeHasChildren).length,
    });
  };

  const handleToolbarClone = () => {
    if (selectedActivities.size !== 1) return;
    openCloneForActivity([...selectedActivities][0]);
  };

  const handleToolbarMove = () => {
    if (selectedActivities.size === 0) return;
    openMoveForActivities([...selectedActivities]);
  };

  const activeFilterCount = [assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories].filter(Boolean).length;
  const mobileCards: MobileActivityCardModel[] = rootRows.map((activity) => ({
    id: activity.id,
    key: activity.key,
    summary: activity.summary,
    description: activity.description,
    createdAt: activity.createdAt,
    lastActivityAt: activity.lastActivityAt,
    lastActivityType: activity.lastActivityType,
    activityType: activity.activityType,
    priorityOption: activity.priorityOption,
    parent: activity.parent,
    treeHasChildren: activity.treeHasChildren,
    workspace: workspaceId && workspaceName ? { id: workspaceId, name: workspaceName } : undefined,
    currentStatus: activity.currentStatus,
    assignee: activity.assignee,
    priority: activity.priority,
  }));
  const hasMobileFilters = Boolean(q || activeFilterCount);

  const listMain = isMobileShell ? (
    <>
      <MobileActivityToolbar
        q={q}
        statusCategories={statusCategories}
        activeFilterCount={activeFilterCount}
        resultTotal={total}
        onUpdate={updateFilterUrl}
        onOpenFilters={() => setFiltersOpen(true)}
        onRefresh={() => {
          setNewActivityAvailable(false);
          appendFeedRef.current = false;
          setFeedCursor(null);
          void fetchActivities();
        }}
        refreshing={listLoading}
      />
      <MobileActivityList
          items={mobileCards}
          loading={listLoading}
          emptyTitle={hasMobileFilters ? 'No matching activities' : 'No activities yet'}
          emptyMessage={
            hasMobileFilters ? 'Try adjusting filters or clear the search query.' : 'Create an activity to get started.'
          }
          showWorkspace
          highlightedId={highlightedActivityId}
          selecting={selecting}
          selectedIds={[...selectedActivities]}
          revealedId={revealedId}
          newActivityAvailable={newActivityAvailable}
          canLoadMore={Boolean(mobileNextCursor)}
          onLoadMore={() => {
            if (!mobileNextCursor) return;
            appendFeedRef.current = true;
            setFeedCursor(mobileNextCursor);
          }}
          onRefreshLatest={() => {
            setNewActivityAvailable(false);
            appendFeedRef.current = false;
            setFeedCursor(null);
            void fetchActivities();
          }}
          onOpen={(activity) => {
            if (selecting) {
              setSelectedActivities((prev) => {
                const next = new Set(prev);
                if (next.has(activity.id)) next.delete(activity.id);
                else next.add(activity.id);
                return next;
              });
              return;
            }
            navigate(activityHref(workspaceId!, activity.id, activity.canonicalPath));
          }}
          onToggleSelect={(activity) => {
            setSelectedActivities((prev) => {
              const next = new Set(prev);
              if (next.has(activity.id)) next.delete(activity.id);
              else next.add(activity.id);
              return next;
            });
          }}
          onLongPress={(activity) => {
            setSelecting(true);
            setSelectedActivities((prev) => new Set(prev).add(activity.id));
          }}
          onActions={(activity) => {
            setRevealedId(null);
            setActionActivity(activity);
          }}
          onSelectAll={() => setSelectedActivities(new Set(mobileCards.map((item) => item.id)))}
          onClearSelection={() => {
            setSelectedActivities(new Set());
            setSelecting(false);
          }}
          onArchiveSelected={() => {
            if (selectedActivities.size === 0) return;
            setBulkArchiveOpen(true);
          }}
        />
        <MobileActivityActionsSheet
          activity={actionActivity}
          users={filterUsers}
          onClose={() => setActionActivity(null)}
          onChanged={() => {
            appendFeedRef.current = false;
            setFeedCursor(null);
            void fetchActivities();
          }}
        />
      <MobileActivityCreateFab onClick={() => setCreateOpen(true)} />
      <MobileActivityFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        mode="workspace"
        workspaceId={workspaceId}
        values={{
          q,
          workspaceIds: filterWorkspaceIds || workspaceId || '',
          assigneeIds,
          reporterIds,
          typeKeys,
          statusKeys,
          statusCategories,
        }}
        onApply={(draft) => {
          const nextWorkspaceId = (draft.workspaceIds || '').split(',')[0]?.trim() || '';
          // Cleared workspace in Filter Activities → all spaces (global Search), keep other filters.
          if (!nextWorkspaceId && isMobileShell) {
            setFiltersOpen(false);
            const params = new URLSearchParams();
            if (draft.q) params.set('q', draft.q);
            if (draft.assigneeIds) params.set('assigneeIds', draft.assigneeIds);
            if (draft.reporterIds) params.set('reporterIds', draft.reporterIds);
            if (draft.typeKeys) params.set('typeKeys', draft.typeKeys);
            if (draft.statusKeys) params.set('statusKeys', draft.statusKeys);
            if (draft.statusCategories) params.set('statusCategories', draft.statusCategories);
            const query = params.toString();
            navigate(query ? `/home/search?${query}` : '/home/search');
            return;
          }
          if (nextWorkspaceId && workspaceId && nextWorkspaceId !== workspaceId) {
            const nextPath = workspaceHref(nextWorkspaceId, filterWorkspaces.find((ws) => ws.id === nextWorkspaceId)?.canonicalPath);
            setFiltersOpen(false);
            const params = new URLSearchParams();
            if (draft.q) params.set('q', draft.q);
            if (draft.assigneeIds) params.set('assigneeIds', draft.assigneeIds);
            if (draft.reporterIds) params.set('reporterIds', draft.reporterIds);
            if (draft.typeKeys) params.set('typeKeys', draft.typeKeys);
            if (draft.statusKeys) params.set('statusKeys', draft.statusKeys);
            if (draft.statusCategories) params.set('statusCategories', draft.statusCategories);
            const query = params.toString();
            navigate(
              query
                ? `${nextPath}/activities?${query}`
                : `${nextPath}/activities`,
            );
            return;
          }
          updateFilterUrl({
            q: draft.q || null,
            workspaceIds: draft.workspaceIds || null,
            assigneeIds: draft.assigneeIds || null,
            reporterIds: draft.reporterIds || null,
            typeKeys: draft.typeKeys || null,
            statusKeys: draft.statusKeys || null,
            statusCategories: draft.statusCategories || null,
            cursor: null,
          });
        }}
        workspaces={filterWorkspaces}
        users={filterUsers}
        types={filterTypes}
        statuses={filterStatuses}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption
      />
      <CreateActivityModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        defaultWorkspaceId={workspaceId}
        onSuccess={(payload) => {
          setCreateOpen(false);
          navigate(`${workspaceHref(payload.workspaceId, payload.workspacePath)}/activities?highlight=${payload.activityId}`);
          showToast({
            variant: 'green',
            rich: true,
            icon: payload.activityTypeIcon ? { name: payload.activityTypeIcon } : { name: 'CircleCheck' },
            title: `${payload.key} created`,
            subtitle: payload.summary,
            reporter: payload.reporter,
            navigateTo: activityHref(payload.workspaceId, payload.activityId, payload.canonicalPath),
          });
        }}
      />
    </>
  ) : (
    <>
      {/* Header with actions */}
      <div style={headerStyle}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>
          Activities
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* IMP-095-2: counts → pager → Export → Settings */}
          <div style={paginationStyle}>
            <span style={{ fontSize: 13, color: '#667085', fontWeight: 400 }}>
              Showing {startIndex} - {endIndex} of {total}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                aria-label="Previous page"
                onClick={handlePrevPage}
                disabled={offset === 0}
                style={{
                  ...paginationBtnStyle,
                  opacity: offset === 0 ? 0.5 : 1,
                  cursor: offset === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Next page"
                onClick={handleNextPage}
                disabled={offset + limit >= total}
                style={{
                  ...paginationBtnStyle,
                  opacity: offset + limit >= total ? 0.5 : 1,
                  cursor: offset + limit >= total ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <ActionButton
            text={selectedActivities.size ? `Export (${selectedActivities.size})` : 'Export'}
            icon={Download}
            color="gray"
            enabled={selectedActivities.size > 0}
            onClick={handleExportSelected}
            title={selectedActivities.size ? 'Export selected activities to CSV' : 'Select activities to export'}
          />
          <ActivityActionsDropdown
            selectionCount={selectedActivities.size}
            open={showActionsMenu}
            onOpenChange={setShowActionsMenu}
            onMove={handleToolbarMove}
            onClone={handleToolbarClone}
            onArchive={() => setBulkArchiveOpen(true)}
            cloneDisabled={selectedActivities.size !== 1}
            cloneDisabledTitle="Select exactly one activity to clone"
          />
          <ActionIconButton icon={Settings2} onClick={() => setShowSettingsModal(true)} title="Configure columns and fields" />
        </div>
      </div>

      <ActivityFiltersBar
        mode="workspace"
        workspaceId={workspaceId}
        q={q}
        workspaceIds={filterWorkspaceIds}
        assigneeIds={assigneeIds}
        reporterIds={reporterIds}
        typeKeys={typeKeys}
        statusKeys={statusKeys}
        statusCategories={statusCategories}
        priorityIds={priorityIds}
        labels={labels}
        ff={ff}
        moreFields={moreFields}
        onUpdate={updateFilterUrl}
        workspaces={[]}
        users={filterUsers}
        types={filterTypes}
        statuses={filterStatuses}
        priorities={filterPriorities}
        labelOptions={filterLabelOptions}
        filterFields={filterFields}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption
        enableMoreFields
      />

      {listLoading && rootRows.length === 0 ? (
        <div style={tableWrapStyle}>
          <NgLoading variant="skeleton" layout="activity-table" label="Loading activities…" />
        </div>
      ) : rootRows.length === 0 ? (
        <div style={{ ...tableWrapStyle, padding: 48, textAlign: 'center' }}>
          <ListTodo size={48} style={{ color: '#D0D5DD', marginBottom: 16 }} />
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8, color: '#111827' }}>
            {q || assigneeIds || reporterIds || typeKeys || statusKeys || statusCategories ? 'No matching activities' : 'No activities yet'}
          </h3>
          <p style={{ color: '#667085', fontSize: 14 }}>
            {q || assigneeIds || reporterIds || typeKeys || statusKeys || statusCategories
              ? 'Try adjusting filters or clear the search query.'
              : 'Create your first activity using the "+ Create" button in the top bar.'}
          </p>
        </div>
      ) : (
      <div style={{ ...tableWrapStyle, position: 'relative' }}>
        {listLoading ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.65)',
              zIndex: 2,
              fontSize: 14,
              color: '#667085',
            }}
          >
            Loading…
          </div>
        ) : null}
        <ActivityTable
          activities={visibleActivities}
          displayColumns={displayColumns}
          highlightedActivityId={highlightedActivityId}
          selectedActivityId={detailActivityId}
          selectedActivities={selectedActivities}
          draggedActivityId={draggedActivityId}
          selectAllChecked={selectAllChecked}
          selectAllIndeterminate={selectAllIndeterminate}
          onSelectAll={handleSelectAll}
          onToggleSelection={toggleActivitySelection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onActivityClick={(id) => setSelectedActivityId(id)}
          onExpandClick={(id) => {
            setExpandedActivityId(id);
            setSelectedActivityId(id);
          }}
          onMoveClick={(id) => openMoveForActivities([id])}
          onCloneClick={openCloneForActivity}
          onArchiveClick={(id) => setArchiveActivityId(id)}
          onToggleTreeExpand={toggleTreeExpand}
          dropIndicator={dropIndicator}
          onSetDropIndicator={setDropIndicator}
        />
      </div>
      )}
    </>
  );

  return (
    <div style={containerStyle}>
      {listMain}

      {showDetail && useOverlayPanel && detailActivityId ? (
        <ActivityDetailOverlay
          activityId={detailActivityId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setSelectedActivityId(target.id)}
        />
      ) : null}
      {showDetail && !useOverlayPanel && detailActivityId ? (
        <ActivityDetailModal
          activityId={detailActivityId}
          onClose={closeDetail}
          onExpand={(id, path) => navigate(activityHref(workspaceId!, id, path))}
          onOpenRelatedActivity={(target) => setSelectedActivityId(target.id)}
        />
      ) : null}

      {/* Settings Modal */}
      {showSettingsModal && (
        <FieldCustomizationModal
          availableFields={availableFields}
          selectedFields={selectedFields}
          onSave={handleFieldSelectionSave}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Clone Modal */}
      <ActivityCloneModal
        activityId={cloneActivityId}
        defaultSummary={cloneSummary}
        defaultDescription={cloneDescription}
        onClose={() => setCloneActivityId(null)}
        onCloned={async (data) => {
          await fetchActivities();
          if (data?.id) setHighlightedActivityId(data.id);
        }}
      />

      <ActivityMoveModal
        open={moveActivityIds.length > 0}
        activityIds={moveActivityIds}
        hierarchy={moveHierarchy}
        preferredWorkspaceId={workspaceId || null}
        onClose={() => {
          setMoveActivityIds([]);
          setMoveHierarchy(null);
        }}
        onMoved={async () => {
          setSelectedActivities(new Set());
          await fetchActivities();
        }}
      />

      <ConfirmDeleteModal
        isOpen={archiveModalOpen}
        title={
          bulkArchiveOpen
            ? `Archive ${selectedActivities.size} items?`
            : 'Archive activity?'
        }
        requireTypedConfirm={false}
        message="Archived activities move to the workspace Archive and are hidden from lists and boards."
        warningBullets={archiveWarningBullets}
        confirmExtraDisabled={archiveImpactLoading}
        itemLabel={
          bulkArchiveOpen
            ? `${selectedActivities.size} activities`
            : mergedActivities.find((a) => a.id === archiveActivityId)?.summary || ''
        }
        confirmButtonLabel={archiveLoading ? 'Archiving…' : 'Archive'}
        loading={archiveLoading}
        onCancel={() => {
          if (archiveLoading) return;
          setArchiveActivityId(null);
          setBulkArchiveOpen(false);
        }}
        onConfirm={async () => {
          const ids = bulkArchiveOpen
            ? [...selectedActivities]
            : archiveActivityId
              ? [archiveActivityId]
              : [];
          if (!workspaceId || ids.length === 0) return;
          setArchiveLoading(true);
          try {
            await archiveActivities(ids, workspaceId);
            showToast({ variant: 'yellow', message: 'Activity archived', icon: { name: 'Archive' } });
            setArchiveActivityId(null);
            setBulkArchiveOpen(false);
            setSelectedActivities(new Set());
            await fetchActivities();
          } catch (e) {
            showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Archive failed' });
          } finally {
            setArchiveLoading(false);
          }
        }}
      />
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: 0 };
const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0, padding: 24, borderBottom: '1px solid #EAECF0' };
const tableWrapStyle: React.CSSProperties = { padding: 0, overflow: 'auto', minHeight: 0 };
const paginationStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16 };
const paginationBtnStyle: React.CSSProperties = { padding: '6px 8px', background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' };
const emptyStateStyle: React.CSSProperties = { textAlign: 'center', padding: 60, display: 'flex', flexDirection: 'column', alignItems: 'center' };
const configureBtnStyle: React.CSSProperties = { padding: '10px 20px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };
