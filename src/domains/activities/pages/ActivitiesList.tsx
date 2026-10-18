import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ChevronLeft, ChevronRight, ListTodo, Download, Settings } from 'lucide-react';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import ActivityTable from '../components/ActivityTable';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import {
  postWorkspaceActivitiesExportCsv,
  postWorkspaceActivitySubtreeIds,
  reorderActivities,
} from '../lib/activity-list-actions';
import ActivityFiltersBar from '../components/ActivityFiltersBar';
import CreateActivityModal from '../components/CreateActivityModal';
import MobileActivityCreateFab from '../components/MobileActivityCreateFab';
import MobileActivityList from '../components/MobileActivityList';
import MobileActivityToolbar from '../components/MobileActivityToolbar';
import MobileActivityFilterSheet from '../components/MobileActivityFilterSheet';
import type { MobileActivityCardModel } from '../components/mobileActivityCardModel';
import { useSearchUrlState } from '../components/search/useSearchUrlState';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import type { StatusTagOption } from '../../../shared/components/StatusTagSelector';
import type { ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import { showToast } from '../../../shared/components/toast';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY, MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';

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
};

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

export default function ActivitiesList() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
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
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [filterUsers, setFilterUsers] = useState<UserSelectorOption[]>([]);
  const [filterTypes, setFilterTypes] = useState<ActivityTypeTagOption[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<StatusTagOption[]>([]);
  const [workspaceName, setWorkspaceName] = useState('');

  const { q, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, workspaceIds: filterWorkspaceIds } = filterUrl;

  const baseApi = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';

  const optionsUrl = useMemo(() => {
    const u = new URL(`${baseApi}/api/search/options`);
    if (workspaceId) u.searchParams.set('workspaceIds', workspaceId);
    return u.toString();
  }, [baseApi, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    const run = async () => {
      setOptionsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(optionsUrl, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`options ${res.status}`);
        const data = (await res.json()) as {
          users: UserSelectorOption[];
          types: ActivityTypeTagOption[];
          statuses: StatusTagOption[];
          workspaces?: Array<{ id: string; name: string }>;
        };
        setFilterUsers(Array.isArray(data.users) ? data.users : []);
        setFilterTypes(Array.isArray(data.types) ? data.types : []);
        setFilterStatuses(Array.isArray(data.statuses) ? data.statuses : []);
        const named = (data.workspaces || []).find((workspace) => workspace.id === workspaceId);
        setWorkspaceName(named?.name || '');
      } catch (e) {
        console.error(e);
        setFilterUsers([]);
        setFilterTypes([]);
        setFilterStatuses([]);
        setWorkspaceName('');
      } finally {
        setOptionsLoading(false);
      }
    };
    void run();
  }, [optionsUrl, workspaceId]);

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
  const [cloneActivityId, setCloneActivityId] = useState<string | null>(null);
  const [deleteActivityId, setDeleteActivityId] = useState<string | null>(null);
  const [cloneSummary, setCloneSummary] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [cloneWithChildren, setCloneWithChildren] = useState(false);
  const [cloneWithAttachments, setCloneWithAttachments] = useState(false);
  const [cloneLoading, setCloneLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const useSplitDetailPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  // NG-095 Critical 4: filters or workspace change clears selection (not pagination offset).
  useEffect(() => {
    setSelectedActivities(new Set());
    setOffset(0);
  }, [workspaceId, q, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories]);

  useEffect(() => {
    setFetchAttempted(false);
    setRootRows([]);
    setLazyChildrenByParentId(new Map());
  }, [workspaceId]);

  const debounceActivitiesRef = useRef<number | null>(null);
  const prevWorkspaceForFetch = useRef<string | undefined>(undefined);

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
  }, [workspaceId, q, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, offset, searchParams, isMobileShell]);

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
        if (d.workspaceId && d.workspaceId !== workspaceId) return;
        if (!d.parentId) break;
        ancestors.push(d.parentId);
        cur = d.parentId;
      }
      if (cancelled || ancestors.length === 0) return;
      const expandIds = [...ancestors].reverse();
      const map = new Map(lazyChildrenRef.current);
      for (const pid of expandIds) {
        if (map.has(pid)) continue;
        const res = await fetch(`${baseApi}/api/workspaces/${workspaceId}/activities/${pid}/children`, {
          credentials: 'include',
          headers,
        });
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

  const fetchActivities = async () => {
    if (!workspaceId) return;
    setListLoading(true);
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

      const response = await fetch(`${baseApi}/api/workspaces/${workspaceId}/activities?${qs.toString()}`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch activities');

      const data = (await response.json()) as {
        items?: Activity[];
        activities?: Activity[];
        total?: number;
      };
      const items = data.items ?? data.activities ?? [];
      setRootRows(Array.isArray(items) ? items : []);
      setTotal(typeof data.total === 'number' ? data.total : 0);
      setLazyChildrenByParentId(new Map());
      setExpandedIds(new Set());
    } catch (error) {
      console.error('Failed to fetch activities:', error);
    } finally {
      setListLoading(false);
      setFetchAttempted(true);
    }
  };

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
          const defaultFields = ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'];
          const fieldKeys = data.fields.map((f: FieldDefinition) => f.key);
          setSelectedFields(defaultFields.filter(f => fieldKeys.includes(f) || ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'].includes(f)));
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
    
    if (!draggedActivityId || draggedActivityId === targetActivityId) {
      setDraggedActivityId(null);
      setDropIndicator(null);
      return;
    }

    try {
      const mode = dropIndicator?.targetId === targetActivityId ? dropIndicator.mode : 'before';

      const dragged = mergedActivities.find(a => a.id === draggedActivityId);
      const target = mergedActivities.find(a => a.id === targetActivityId);
      const draggedLevel = dragged?.activityTypeLevel ?? null;
      const targetLevel = target?.activityTypeLevel ?? null;

      const isAllowed = (() => {
        if (!dragged || !target) return false;
        if (draggedLevel == null || targetLevel == null) return false;
        if (mode === 'inside') return targetLevel === draggedLevel + 1;
        // orphaning (drop before/after a root item) is allowed
        if ((target.parentId ?? null) === null) return true;
        return (
          draggedLevel === targetLevel &&
          (dragged.parentId ?? null) === (target.parentId ?? null)
        );
      })();

      if (!isAllowed) {
        showToast({
          variant: 'red',
          message: 'Move blocked: drop inside a parent exactly one level above, or reorder within the same sibling set.',
        });
        setDraggedActivityId(null);
        setDropIndicator(null);
        return;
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

      await fetchActivities();
    } catch (error) {
      console.error('Failed to reorder activities:', error);
      await fetchActivities();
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

  const defaultColumns = ['Type', 'Key', 'Summary', 'Reporter', 'Assignee', 'Status', 'Updated'];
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
    [rootRows, expandedIds, lazyChildrenByParentId, hierarchyDisabled],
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
            onClick={() => navigate(`/workspaces/${workspaceId}/settings`)}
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
        const res = await fetch(
          `${baseApi}/api/workspaces/${workspaceId}/activities/${activityId}/children`,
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
  const showSplitPanel = useSplitDetailPanel && showDetail;

  const activeFilterCount = [assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories].filter(Boolean).length;
  const mobileCards: MobileActivityCardModel[] = rootRows.map((activity) => ({
    id: activity.id,
    key: activity.key,
    summary: activity.summary,
    description: activity.description,
    createdAt: activity.createdAt,
    parent: activity.parent,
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
        onUpdate={updateFilterUrl}
        onOpenFilters={() => setFiltersOpen(true)}
      />
      {listLoading && rootRows.length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', color: '#667085' }}>Loading activities…</div>
      ) : (
        <MobileActivityList
          items={mobileCards}
          loading={listLoading}
          emptyTitle={hasMobileFilters ? 'No matching activities' : 'No activities yet'}
          emptyMessage={
            hasMobileFilters ? 'Try adjusting filters or clear the search query.' : 'Create an activity to get started.'
          }
          showWorkspace
          highlightedId={highlightedActivityId}
          pageLabel={`Showing ${startIndex} - ${endIndex} of ${total}`}
          canPrev={offset > 0}
          canNext={offset + limit < total}
          onPrev={handlePrevPage}
          onNext={handleNextPage}
          onOpen={(activity) => navigate(`/workspaces/${workspaceId}/activities/${activity.key}`)}
        />
      )}
      <MobileActivityCreateFab onClick={() => setCreateOpen(true)} />
      <MobileActivityFilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        mode="workspace"
        workspaceId={workspaceId}
        values={{
          q,
          workspaceIds: filterWorkspaceIds,
          assigneeIds,
          reporterIds,
          typeKeys,
          statusKeys,
          statusCategories,
        }}
        onApply={(draft) =>
          updateFilterUrl({
            q: draft.q || null,
            workspaceIds: draft.workspaceIds || null,
            assigneeIds: draft.assigneeIds || null,
            reporterIds: draft.reporterIds || null,
            typeKeys: draft.typeKeys || null,
            statusKeys: draft.statusKeys || null,
            statusCategories: draft.statusCategories || null,
            cursor: null,
          })
        }
        workspaces={[]}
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
          navigate(`/workspaces/${payload.workspaceId}/activities?highlight=${payload.activityId}`);
          showToast({
            variant: 'green',
            rich: true,
            icon: payload.activityTypeIcon ? { name: payload.activityTypeIcon } : { name: 'CircleCheck' },
            title: `${payload.key} created`,
            subtitle: payload.summary,
            reporter: payload.reporter,
            navigateTo: `/workspaces/${payload.workspaceId}/activities/${payload.key}`,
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
          <ActionIconButton icon={Settings} onClick={() => setShowSettingsModal(true)} title="Configure columns and fields" />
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
        onUpdate={updateFilterUrl}
        workspaces={[]}
        users={filterUsers}
        types={filterTypes}
        statuses={filterStatuses}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption
      />

      {listLoading && rootRows.length === 0 ? (
        <div style={{ ...tableWrapStyle, padding: 48, textAlign: 'center', color: '#667085' }}>
          Loading activities…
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
          onCloneClick={(id) => {
            const a = mergedActivities.find((x) => x.id === id);
            setCloneActivityId(id);
            setCloneSummary(a ? `${a.summary} (clone)` : '');
            setCloneDescription(a?.description || '');
            setCloneWithChildren(false);
            setCloneWithAttachments(false);
          }}
          onDeleteClick={(id) => setDeleteActivityId(id)}
          onToggleTreeExpand={toggleTreeExpand}
          dropIndicator={dropIndicator}
          onSetDropIndicator={setDropIndicator}
        />
      </div>
      )}
    </>
  );

  return (
    <div style={showSplitPanel ? splitOuterStyle : containerStyle}>
      {showSplitPanel ? (
        <div style={splitRowStyle}>
          <div style={splitLeftStyle}>{listMain}</div>
          <div style={splitRightStyle}>
            {detailActivityId && (
              <ActivityDetailPanel
                activityId={detailActivityId}
                onClose={() => {
                  setSelectedActivityId(null);
                  setExpandedActivityId(null);
                }}
                onExpand={(key: string) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
              />
            )}
          </div>
        </div>
      ) : (
        listMain
      )}

      {/* Activity detail — modal on narrow viewports (NG-059 Q2-B) */}
      {showDetail && !showSplitPanel && (
        <ActivityDetailModal
          activityId={detailActivityId || ''}
          onClose={() => {
            setSelectedActivityId(null);
            setExpandedActivityId(null);
          }}
          onExpand={(key: string) => navigate(`/workspaces/${workspaceId}/activities/${key}`)}
        />
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <FieldCustomizationModal
          availableFields={availableFields}
          selectedFields={selectedFields}
          onSave={handleFieldSelectionSave}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      {/* Clone Modal (simple inline modal) */}
      {cloneActivityId ? (
        <div style={cloneOverlayStyle} onClick={() => !cloneLoading && setCloneActivityId(null)}>
          <div style={cloneModalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#111827' }}>Clone activity</h3>
              <button
                type="button"
                onClick={() => setCloneActivityId(null)}
                disabled={cloneLoading}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#667085' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gap: 12 }}>
              <div>
                <label style={cloneLabelStyle}>Summary</label>
                <input
                  value={cloneSummary}
                  onChange={(e) => setCloneSummary(e.target.value)}
                  style={cloneInputStyle}
                  placeholder="Summary"
                  disabled={cloneLoading}
                />
              </div>
              <div>
                <label style={cloneLabelStyle}>Description</label>
                <textarea
                  value={cloneDescription}
                  onChange={(e) => setCloneDescription(e.target.value)}
                  style={{ ...cloneInputStyle, minHeight: 90, resize: 'vertical' }}
                  placeholder="Description"
                  disabled={cloneLoading}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' }}>
                <input
                  type="checkbox"
                  checked={cloneWithChildren}
                  onChange={(e) => setCloneWithChildren(e.target.checked)}
                  disabled={cloneLoading}
                />
                With children (full subtree)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' }}>
                <input
                  type="checkbox"
                  checked={cloneWithAttachments}
                  onChange={(e) => setCloneWithAttachments(e.target.checked)}
                  disabled={cloneLoading}
                />
                With attachments (only this activity)
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => setCloneActivityId(null)} style={cloneCancelBtnStyle} disabled={cloneLoading}>
                  Cancel
                </button>
                <button
                  type="button"
                  style={cloneSubmitBtnStyle}
                  disabled={cloneLoading || !cloneSummary.trim()}
                  onClick={async () => {
                    setCloneLoading(true);
                    try {
                      const token = localStorage.getItem('token');
                      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
                      const res = await fetch(`${base}/api/activities/${cloneActivityId}/clone`, {
                        method: 'POST',
                        headers: {
                          Authorization: `Bearer ${token}`,
                          'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                          summary: cloneSummary,
                          description: cloneDescription,
                          withChildren: cloneWithChildren,
                          withAttachments: cloneWithAttachments,
                        }),
                      });
                      if (!res.ok) {
                        const data = await res.json().catch(() => ({}));
                        showToast({ variant: 'red', message: data?.error || 'Failed to clone activity' });
                        return;
                      }
                      const data = await res.json();
                      setCloneActivityId(null);
                      await fetchActivities();
                      if (data?.id) setHighlightedActivityId(data.id);
                    } catch (e) {
                      showToast({ variant: 'red', message: 'Failed to clone activity' });
                    } finally {
                      setCloneLoading(false);
                    }
                  }}
                >
                  {cloneLoading ? 'Cloning…' : 'Clone'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteActivityId)}
        title="Delete activity"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{mergedActivities.find((a) => a.id === deleteActivityId)?.summary}"</strong>?
          </p>
        }
        itemLabel={mergedActivities.find((a) => a.id === deleteActivityId)?.summary || ''}
        confirmLabel="Type the activity summary to confirm:"
        confirmButtonLabel="Delete activity"
        loading={deleteLoading}
        warningBullets={
          deleteActivityId
            ? (() => {
                const children = mergedActivities.filter((a) => (a.parentId ?? null) === deleteActivityId);
                return children.length > 0 ? [`Has ${children.length} child activities (delete is blocked until moved/removed).`] : [];
              })()
            : []
        }
        onCancel={() => setDeleteActivityId(null)}
        onConfirm={async () => {
          if (!deleteActivityId) return;
          setDeleteLoading(true);
          try {
            const token = localStorage.getItem('token');
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
            const res = await fetch(`${base}/api/activities/${deleteActivityId}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) {
              const data = await res.json().catch(() => ({}));
              showToast({ variant: 'red', message: data?.error || 'Failed to delete activity' });
              return;
            }
            setDeleteActivityId(null);
            await fetchActivities();
          } catch {
            showToast({ variant: 'red', message: 'Failed to delete activity' });
          } finally {
            setDeleteLoading(false);
          }
        }}
      />
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: 0 };
const splitOuterStyle: React.CSSProperties = {
  ...containerStyle,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 'calc(100vh - 56px)',
  padding: 0,
};
const splitRowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  flex: 1,
  minHeight: 0,
  gap: 0,
  alignItems: 'stretch',
};
const splitLeftStyle: React.CSSProperties = {
  width: '50%',
  flexShrink: 0,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  overflow: 'auto',
};
const splitRightStyle: React.CSSProperties = {
  width: '50%',
  flexShrink: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
};
const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 0, padding: 24, borderBottom: '1px solid #EAECF0' };
const tableWrapStyle: React.CSSProperties = { padding: 0, overflow: 'auto', minHeight: 0 };
const paginationStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 16 };
const paginationBtnStyle: React.CSSProperties = { padding: '6px 8px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center' };
const emptyStateStyle: React.CSSProperties = { textAlign: 'center', padding: 60, display: 'flex', flexDirection: 'column', alignItems: 'center' };
const configureBtnStyle: React.CSSProperties = { padding: '10px 20px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };

const cloneOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const cloneModalStyle: React.CSSProperties = {
  background: '#fff',
  borderRadius: 12,
  padding: 20,
  width: '90%',
  maxWidth: 560,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const cloneLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 6,
  color: '#344054',
};

const cloneInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  fontFamily: 'inherit',
};

const cloneCancelBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
  color: '#344054',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const cloneSubmitBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  border: '1px solid #111827',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 700,
  cursor: 'pointer',
};
