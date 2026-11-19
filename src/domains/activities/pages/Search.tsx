import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Filter, FilterX, Search as SearchIcon, Settings2 } from 'lucide-react';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { showToast } from '../../../shared/components/toast';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import ActivityDetailResizeHandle from '../components/ActivityDetailResizeHandle';
import { useActivityDetailPanelWidth } from '../hooks/useActivityDetailPanelWidth';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import SearchTable from '../components/search/SearchTable';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ActivityActionsDropdown from '../components/ActivityActionsDropdown';
import ActivityCloneModal from '../components/ActivityCloneModal';
import ActivityMoveModal from '../components/ActivityMoveModal';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import type { StatusTagOption } from '../../../shared/components/StatusTagSelector';
import type { ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import { useSearchUrlState } from '../components/search/useSearchUrlState';
import ActivityFiltersBar from '../components/ActivityFiltersBar';
import CreateActivityModal from '../components/CreateActivityModal';
import MobileActivityCreateFab from '../components/MobileActivityCreateFab';
import MobileActivityList from '../components/MobileActivityList';
import MobileActivityToolbar from '../components/MobileActivityToolbar';
import MobileActivityFilterSheet from '../components/MobileActivityFilterSheet';
import MobileActivityActionsSheet from '../components/MobileActivityActionsSheet';
import type { MobileActivityCardModel } from '../components/mobileActivityCardModel';
import { postSearchExportCsv } from '../lib/activity-list-actions';
import type { SavedFilterQueryV1 } from '../../../shared/lib/savedFiltersApi';
import SaveViewModal from '../components/SaveViewModal';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import useMobilePullToRefresh from '../../../shared/hooks/useMobilePullToRefresh';
import { DETAIL_SPLIT_MEDIA_QUERY, MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { CURRENT_USER_ASSIGNEE_TOKEN } from '../../../shared/lib/mobileOwnWorkQuery';
import { useActivityUpdatedSync } from '../hooks/useActivityUpdatedSync';

export default function Search() {
  const navigate = useNavigate();
  const { state: url, update: updateUrl } = useSearchUrlState();

  // Pure helpers should be function declarations (hoisted) to avoid TDZ in prod bundles.
  function csv(values: string[]) {
    return values.filter(Boolean).join(',');
  }

  function parseCsv(raw: string | null) {
    return (raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function parseSortValue(raw: string | null) {
    const v = (raw || '').trim();
    if (!v) return { by: 'updatedAt', order: 'desc' as const };
    const [by, order] = v.split(':').map((s) => s.trim());
    return {
      by: by || 'updatedAt',
      order: order === 'asc' ? ('asc' as const) : ('desc' as const),
    };
  }

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Activity[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [cursorBackStack, setCursorBackStack] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveRowId, setArchiveRowId] = useState<string | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [cloneActivityId, setCloneActivityId] = useState<string | null>(null);
  const [cloneSummary, setCloneSummary] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [moveActivityIds, setMoveActivityIds] = useState<string[]>([]);
  const [movePreferredWorkspaceId, setMovePreferredWorkspaceId] = useState<string | null>(null);
  const [moveHierarchy, setMoveHierarchy] = useState<{ hasParent: boolean; childCount: number } | null>(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [catalogueFields, setCatalogueFields] = useState<Array<{ id: string; name: string; key: string; type: string; isSystem: boolean }>>([]);
  const defaultSelectedColumns = useMemo(
    () => ['Workspace', 'Type', 'Key', 'Summary', 'Status', 'Priority', 'Assignee', 'Reporter', 'Due date', 'Updated'],
    [],
  );
  const { widthPx: detailPanelWidthPx, onWidthChange: onDetailWidthChange, onWidthCommit: onDetailWidthCommit } =
    useActivityDetailPanelWidth();
  const [selectedColumns, setSelectedColumns] = useState<string[]>(() => defaultSelectedColumns);
  const [showSaveViewModal, setShowSaveViewModal] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [feedCursor, setFeedCursor] = useState<string | null>(null);
  const [feedItems, setFeedItems] = useState<Activity[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [actionActivity, setActionActivity] = useState<MobileActivityCardModel | null>(null);
  const [newActivityAvailable, setNewActivityAvailable] = useState(false);
  const appendFeedRef = useRef(false);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [types, setTypes] = useState<ActivityTypeTagOption[]>([]);
  const [statuses, setStatuses] = useState<StatusTagOption[]>([]);
  const [priorities, setPriorities] = useState<Array<{ id: string; key?: string; name: string; color?: string | null }>>([]);
  const [labelOptions, setLabelOptions] = useState<string[]>([]);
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

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const nextPageCacheRef = useRef<Record<string, { items: Activity[]; nextCursor: string | null }>>({});

  const { q, sort, pageSize, cursor, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, duePreset, openOnly, moreFields, priorityIds, labels, ff, cols } = url;
  const baseApi = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';

  useEffect(() => {
    const token = localStorage.getItem('token');
    let cancelled = false;
    void fetch(`${baseApi}/api/workspace-settings/fields`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then(async (response) => {
        if (!response.ok) return [];
        return response.json();
      })
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        setCatalogueFields(data);
      })
      .catch(() => {
        if (!cancelled) setCatalogueFields([]);
      });
    return () => {
      cancelled = true;
    };
  }, [baseApi]);

  const queryUrl = useMemo(() => {
    const url = new URL(`${baseApi}/api/search`);
    if (q) url.searchParams.set('q', q);
    if (isMobileShell) {
      url.searchParams.set('sort', 'lastActivity:desc');
      url.searchParams.set('pageSize', '20');
      if (feedCursor) url.searchParams.set('cursor', feedCursor);
    } else {
      if (sort) url.searchParams.set('sort', sort);
      if (pageSize) url.searchParams.set('pageSize', pageSize);
      if (cursor) url.searchParams.set('cursor', cursor);
    }
    if (workspaceIds) url.searchParams.set('workspaceIds', workspaceIds);
    if (assigneeIds) url.searchParams.set('assigneeIds', assigneeIds);
    if (reporterIds) url.searchParams.set('reporterIds', reporterIds);
    if (typeKeys) url.searchParams.set('typeKeys', typeKeys);
    if (statusKeys) url.searchParams.set('statusKeys', statusKeys);
    if (statusCategories) url.searchParams.set('statusCategories', statusCategories);
    if (duePreset) url.searchParams.set('duePreset', duePreset);
    if (openOnly) url.searchParams.set('openOnly', openOnly);
    if (priorityIds) url.searchParams.set('priorityIds', priorityIds);
    if (labels) url.searchParams.set('labels', labels);
    if (ff) url.searchParams.set('ff', ff);
    return url.toString();
  }, [baseApi, q, sort, pageSize, cursor, feedCursor, isMobileShell, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, duePreset, openOnly, priorityIds, labels, ff]);

  const optionsUrl = useMemo(() => {
    const url = new URL(`${baseApi}/api/search/options`);
    return url.toString();
  }, [baseApi]);

  useEffect(() => {
    const run = async () => {
      setOptionsLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(optionsUrl, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`Failed to load filter options (${res.status})`);
        const data = (await res.json()) as {
          workspaces: WorkspaceSelectorOption[];
          users: UserSelectorOption[];
          types: ActivityTypeTagOption[];
          statuses: StatusTagOption[];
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
        setWorkspaces(Array.isArray(data.workspaces) ? data.workspaces : []);
        setUsers(Array.isArray(data.users) ? data.users : []);
        setTypes(Array.isArray(data.types) ? data.types : []);
        setStatuses(Array.isArray(data.statuses) ? data.statuses : []);
        setPriorities(Array.isArray(data.priorities) ? data.priorities : []);
        setLabelOptions(Array.isArray(data.labels) ? data.labels : []);
        setFilterFields(Array.isArray(data.filterFields) ? data.filterFields : []);
      } catch (e) {
        console.error(e);
        setWorkspaces([]);
        setUsers([]);
        setTypes([]);
        setStatuses([]);
        setPriorities([]);
        setLabelOptions([]);
        setFilterFields([]);
      } finally {
        setOptionsLoading(false);
      }
    };
    void run();
  }, [optionsUrl]);

  // Reset paging history when the query (excluding cursor) changes.
  // Clear feed so mobile category/filter nav shows skeleton fragments (not stale cards + circle).
  useEffect(() => {
    setCursorBackStack([]);
    setFeedCursor(null);
    appendFeedRef.current = false;
    setSelecting(false);
    setRevealedId(null);
    nextPageCacheRef.current = {};
    setFeedItems([]);
    setItems([]);
    setLoading(true);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sort, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, duePreset, openOnly, priorityIds, labels, ff]);

  // NG-095 Critical 4: clear selection when filters change — not on cursor-only paging; not on sort-only change.
  useEffect(() => {
    setSelectedIds([]);
  }, [q, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories, duePreset, openOnly, priorityIds, labels, ff]);

  const fetchItems = (immediate: boolean, opts?: { silent?: boolean }) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const run = async () => {
      const append = isMobileShell && appendFeedRef.current;
      appendFeedRef.current = false;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!opts?.silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const token = localStorage.getItem('token');
        if (cursor && nextPageCacheRef.current[cursor]) {
          const cached = nextPageCacheRef.current[cursor];
          setItems(cached.items || []);
          setNextCursor(cached.nextCursor ?? null);
          return;
        }

        const res = await fetch(queryUrl, {
          credentials: 'include',
          signal: controller.signal,
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) throw new Error(`Failed to load search results (${res.status})`);
        const data = (await res.json()) as { items: Activity[]; nextCursor: string | null; totalCount?: number };
        const incoming = data.items || [];
        if (isMobileShell) {
          setFeedItems((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((item) => item.id));
            return [...prev, ...incoming.filter((item) => !seen.has(item.id))];
          });
        }
        setItems(incoming);
        setNextCursor(data.nextCursor ?? null);
        setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : null);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setError(e?.message || 'Failed to load search results');
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    };

    if (immediate) void run();
    else debounceRef.current = window.setTimeout(run, 300);
  };

  const refreshFromDetailPanel = useCallback(() => {
    if (isMobileShell) {
      setNewActivityAvailable(true);
      return;
    }
    fetchItems(true, { silent: true });
  }, [queryUrl, cursor, isMobileShell]);

  useActivityUpdatedSync(refreshFromDetailPanel);

  useEffect(() => {
    // Debounced (300ms) + cancellation to avoid flicker/races/stale results.
    fetchItems(false);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryUrl]);

  const displayColumns = useMemo(() => selectedColumns, [selectedColumns]);

  useEffect(() => {
    const fromUrl = cols
      ? cols
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (fromUrl.length) {
      setSelectedColumns(fromUrl);
      return;
    }
    setSelectedColumns(defaultSelectedColumns);
  }, [cols, defaultSelectedColumns]);

  const handleExport = async () => {
    if (selectedIds.length === 0) return;
    try {
      await postSearchExportCsv(selectedIds, selectedColumns);
    } catch (e) {
      console.error(e);
    }
  };

  const handleArchiveSelected = async () => {
    const idsToArchive = archiveRowId ? [archiveRowId] : selectedIds;
    if (idsToArchive.length === 0) return;
    setArchiveLoading(true);
    try {
      const result = await archiveActivities(idsToArchive);
      showToast({
        variant: 'yellow',
        icon: { name: 'Archive' },
        message: `Archived ${result.archived} item${result.archived === 1 ? '' : 's'}${result.skipped ? ` (${result.skipped} skipped)` : ''}`,
      });
      setArchiveModalOpen(false);
      setArchiveRowId(null);
      setSelectedIds([]);
      fetchItems(true);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Archive failed' });
    } finally {
      setArchiveLoading(false);
    }
  };

  const archiveTargetCount = archiveRowId ? 1 : selectedIds.length;
  const archiveTargetIds = useMemo(
    () => (archiveRowId ? [archiveRowId] : selectedIds),
    [archiveRowId, selectedIds],
  );
  const archiveWorkspaceId = useMemo(() => {
    if (archiveTargetIds.length === 0) return undefined;
    const wsIds = new Set(
      archiveTargetIds
        .map((id) => items.find((a) => a.id === id)?.workspace?.id)
        .filter(Boolean) as string[],
    );
    return wsIds.size === 1 ? [...wsIds][0] : undefined;
  }, [archiveTargetIds, items]);
  const { warningBullets: archiveWarningBullets, loading: archiveImpactLoading } =
    useActivityArchiveImpact(archiveTargetIds, {
      workspaceId: archiveWorkspaceId,
      enabled: archiveModalOpen && archiveTargetIds.length > 0,
    });
  const archiveTargetLabel =
    archiveRowId != null
      ? items.find((a) => a.id === archiveRowId)?.summary ?? ''
      : `${selectedIds.length} items`;

  const openMoveForActivities = (ids: string[]) => {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return;
    const pool = [...items, ...feedItems];
    const source = pool.filter((a) => unique.includes(a.id));
    setMoveActivityIds(unique);
    const preferred =
      source.find((a) => a.workspace?.id)?.workspace?.id ||
      source.map((a) => a.workspace?.id).find(Boolean) ||
      null;
    setMovePreferredWorkspaceId(preferred || null);
    setMoveHierarchy({
      hasParent: source.some((a) => Boolean(a.parent?.key || a.parent?.id)),
      childCount: 0,
    });
  };

  const handleToolbarMove = () => {
    if (selectedIds.length === 0) return;
    openMoveForActivities(selectedIds);
  };

  const openCloneForActivity = (id: string) => {
    const a = items.find((x) => x.id === id);
    setCloneActivityId(id);
    setCloneSummary(a ? `${a.summary} (clone)` : '');
    setCloneDescription('');
  };

  const handleToolbarClone = () => {
    if (selectedIds.length !== 1) return;
    openCloneForActivity(selectedIds[0]);
  };

  const sortState = useMemo(() => parseSortValue(sort), [sort]);

  const saveViewQueryJson: SavedFilterQueryV1 = useMemo(() => {
    const parsedDuePreset = duePreset === 'today' || duePreset === 'overdue' ? duePreset : undefined;
    const labelList = labels
      ? labels
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const moreList = moreFields
      ? moreFields
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const fieldFilters: Record<string, string[]> = {};
    if (ff) {
      for (const chunk of ff.split(';')) {
        const trimmed = chunk.trim();
        if (!trimmed) continue;
        const colon = trimmed.indexOf(':');
        if (colon <= 0) continue;
        const fieldId = trimmed.slice(0, colon).trim();
        const values = trimmed
          .slice(colon + 1)
          .split('|')
          .map((v) => v.trim())
          .filter(Boolean);
        if (fieldId && values.length) fieldFilters[fieldId] = values;
      }
    }
    return {
      version: 1,
      q: q || '',
      workspaceIds: parseCsv(workspaceIds),
      typeKeys: parseCsv(typeKeys),
      statusKeys: parseCsv(statusKeys),
      statusCategories: parseCsv(statusCategories),
      assigneeIds: parseCsv(assigneeIds),
      reporterIds: parseCsv(reporterIds),
      duePreset: parsedDuePreset,
      openOnly: openOnly === 'true' ? true : undefined,
      priorityIds: parseCsv(priorityIds),
      labels: labelList.length ? labelList : undefined,
      moreFields: moreList.length ? moreList : undefined,
      fieldFilters: Object.keys(fieldFilters).length ? fieldFilters : undefined,
      visibleColumns: selectedColumns,
      sort: { field: sortState.by, direction: sortState.order },
      pageSize: pageSize ? Number(pageSize) : 50,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, workspaceIds, typeKeys, statusKeys, statusCategories, assigneeIds, reporterIds, duePreset, openOnly, priorityIds, labels, moreFields, ff, sortState.by, sortState.order, pageSize, selectedColumns]);

  const handleNextPage = () => {
    if (!nextCursor) return;
    if (cursor) setCursorBackStack((s) => [...s, cursor]);
    else setCursorBackStack((s) => [...s, '']);
    updateUrl({ cursor: nextCursor });
  };

  const handleResetCursor = () => updateUrl({ cursor: null });

  const handlePrevPage = () => {
    setCursorBackStack((stack) => {
      if (stack.length === 0) return stack;
      const nextStack = stack.slice(0, -1);
      const prevCursor = stack[stack.length - 1] || null;
      updateUrl({ cursor: prevCursor });
      return nextStack;
    });
  };

  const handlePageSizeChange = (next: string) => {
    updateUrl({ pageSize: next, cursor: null });
    setCursorBackStack([]);
    nextPageCacheRef.current = {};
  };

  const handleSortChange = (nextSort: string) => {
    updateUrl({ sort: nextSort, cursor: null });
  };

  // Prefetch next page (best-effort) to make Next feel instant.
  useEffect(() => {
    if (!nextCursor || loading) return;
    if (nextPageCacheRef.current[nextCursor]) return;
    const token = localStorage.getItem('token');
    const url = new URL(queryUrl);
    url.searchParams.set('cursor', nextCursor);
    fetch(url.toString(), {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (!Array.isArray(data.items)) return;
        nextPageCacheRef.current[nextCursor] = { items: data.items, nextCursor: data.nextCursor ?? null };
      })
      .catch(() => {});
  }, [nextCursor, loading, queryUrl]);

  const useSplitPanel = useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const showRightPanel = useSplitPanel && Boolean(selectedActivityId);

  const pageIndex = cursorBackStack.length + 1;
  const parsedPageSize = Number(pageSize || 50) || 50;
  const totalPages = typeof totalCount === 'number' ? Math.max(1, Math.ceil(totalCount / parsedPageSize)) : null;
  const rangeStart = typeof totalCount === 'number' && totalCount > 0 ? (pageIndex - 1) * parsedPageSize + 1 : 0;
  const rangeEnd =
    typeof totalCount === 'number' && totalCount > 0 ? Math.min(pageIndex * parsedPageSize, totalCount) : 0;

  const handleResetFilters = () =>
    updateUrl({
      q: null,
      workspaceIds: null,
      assigneeIds: isMobileShell ? CURRENT_USER_ASSIGNEE_TOKEN : null,
      reporterIds: null,
      typeKeys: null,
      statusKeys: null,
      statusCategories: null,
      duePreset: null,
      openOnly: null,
      moreFields: null,
      priorityIds: null,
      labels: null,
      ff: null,
      cols: null,
      cursor: null,
    });

  const activeFilterCount = [workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories].filter(Boolean).length;
  const mobileSource = feedItems.length > 0 ? feedItems : items;
  const mobileCards: MobileActivityCardModel[] = mobileSource.map((activity) => ({
    id: activity.id,
    key: activity.key,
    summary: activity.summary,
    description: activity.description,
    createdAt: activity.createdAt,
    lastActivityAt: activity.lastActivityAt,
    lastActivityType: activity.lastActivityType,
    workspace: activity.workspace,
    parent: activity.parent,
    activityType: activity.activityType,
    currentStatus: activity.currentStatus,
    assignee: activity.assignee,
    priority: activity.priority,
    priorityOption: activity.priorityOption,
  }));
  const hasMobileFilters = Boolean(q || activeFilterCount);
  const mobileListScrollRef = useRef<HTMLDivElement | null>(null);

  const refreshMobileSearch = useCallback(() => {
    setNewActivityAvailable(false);
    appendFeedRef.current = false;
    setFeedCursor(null);
    fetchItems(true);
  }, []);

  const { indicatorStyle: pullIndicatorStyle, indicatorLabel: pullIndicatorLabel } = useMobilePullToRefresh({
    enabled: isMobileShell,
    refreshing: loading,
    onRefresh: refreshMobileSearch,
    scrollRef: mobileListScrollRef,
  });

  if (isMobileShell) {
    return (
      <div style={mobilePageStyle}>
        <MobileActivityToolbar
          q={q}
          statusCategories={statusCategories}
          activeFilterCount={activeFilterCount}
          resultTotal={totalCount}
          onUpdate={updateUrl}
          onOpenFilters={() => setFiltersOpen(true)}
          onRefresh={refreshMobileSearch}
          refreshing={loading}
        />
        <div ref={mobileListScrollRef} style={mobileListScrollStyle}>
          <div style={pullIndicatorStyle} aria-live="polite">
            {pullIndicatorLabel}
          </div>
          <MobileActivityList
            items={mobileCards}
            loading={loading}
            error={error}
            emptyTitle={hasMobileFilters ? 'No matching activities' : 'No activities yet'}
            emptyMessage={hasMobileFilters ? 'Try adjusting filters or clear the search query.' : 'Create an activity to get started.'}
            showWorkspace
            selecting={selecting}
            selectedIds={selectedIds}
            revealedId={revealedId}
            newActivityAvailable={newActivityAvailable}
            canLoadMore={Boolean(nextCursor)}
            onLoadMore={() => {
              if (!nextCursor) return;
              appendFeedRef.current = true;
              setFeedCursor(nextCursor);
            }}
            onRefreshLatest={refreshMobileSearch}
            onOpen={(activity) => {
              if (selecting) {
                setSelectedIds((prev) => prev.includes(activity.id) ? prev.filter((id) => id !== activity.id) : [...prev, activity.id]);
                return;
              }
              if (!activity.workspace?.id) return;
              navigate(`/workspaces/${activity.workspace.id}/activities/${activity.key}`);
            }}
            onToggleSelect={(activity) => {
              setSelectedIds((prev) => prev.includes(activity.id) ? prev.filter((id) => id !== activity.id) : [...prev, activity.id]);
            }}
            onLongPress={(activity) => {
              setSelecting(true);
              setSelectedIds((prev) => prev.includes(activity.id) ? prev : [...prev, activity.id]);
            }}
            onActions={(activity) => {
              setRevealedId(null);
              setActionActivity(activity);
            }}
            onSelectAll={() => setSelectedIds(mobileCards.map((item) => item.id))}
            onClearSelection={() => {
              setSelectedIds([]);
              setSelecting(false);
            }}
            onArchiveSelected={() => {
              if (selectedIds.length === 0) return;
              setArchiveRowId(null);
              setArchiveModalOpen(true);
            }}
          />
        </div>
        <MobileActivityActionsSheet
          activity={actionActivity}
          users={users}
          onClose={() => setActionActivity(null)}
          onChanged={() => {
            appendFeedRef.current = false;
            setFeedCursor(null);
            fetchItems(true);
          }}
        />
        <MobileActivityCreateFab label="Create activity" onClick={() => setCreateOpen(true)} />
        <MobileActivityFilterSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          mode="global"
          values={{ q, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories }}
          onApply={(draft) =>
            updateUrl({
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
          workspaces={workspaces}
          users={users}
          types={types}
          statuses={statuses}
          optionsLoading={optionsLoading}
          parseCsv={parseCsv}
          csv={csv}
          showMyselfFilterOption
        />
        <CreateActivityModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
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
      </div>
    );
  }

  return (
    <div style={pageStyle}>
      <div style={headerRowStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SearchIcon size={18} style={{ color: '#111827' }} />
          <div style={{ fontSize: 18, fontWeight: 900, color: '#111827' }}>Search</div>
        </div>

        <div style={headerRightStyle}>
          <span style={searchToolbarMetaStyle}>
            {typeof totalCount === 'number'
              ? `${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${totalCount.toLocaleString()}`
              : '—'}
            {typeof totalCount === 'number' && totalPages
              ? ` · Page ${pageIndex.toLocaleString()} of ${totalPages.toLocaleString()}`
              : ''}
          </span>

          <select value={pageSize} onChange={(e) => handlePageSizeChange(e.target.value)} style={pageSizeSelectStyle} aria-label="Page size">
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="200">200</option>
          </select>

          <button
            type="button"
            aria-label="Previous page"
            disabled={cursorBackStack.length === 0}
            onClick={handlePrevPage}
            style={{
              ...searchPagerBtnStyle,
              opacity: cursorBackStack.length === 0 ? 0.5 : 1,
              cursor: cursorBackStack.length === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Next page"
            disabled={!nextCursor}
            onClick={handleNextPage}
            style={{
              ...searchPagerBtnStyle,
              opacity: !nextCursor ? 0.5 : 1,
              cursor: !nextCursor ? 'not-allowed' : 'pointer',
            }}
          >
            <ChevronRight size={16} />
          </button>

          <ActionButton text="Reset filters" icon={FilterX} color="gray" enabled onClick={handleResetFilters} />

          <ActionButton text="Save view" icon={Filter} color="gray" enabled onClick={() => setShowSaveViewModal(true)} />
          <ActionButton
            text={selectedIds.length ? `Export (${selectedIds.length})` : 'Export'}
            icon={Download}
            color="gray"
            enabled={selectedIds.length > 0}
            onClick={handleExport}
            title={selectedIds.length ? 'Export selected activities to CSV' : 'Select activities to export'}
          />
          <ActivityActionsDropdown
            selectionCount={selectedIds.length}
            open={showActionsMenu}
            onOpenChange={setShowActionsMenu}
            onMove={handleToolbarMove}
            onClone={handleToolbarClone}
            onArchive={() => setArchiveModalOpen(true)}
            cloneDisabled={selectedIds.length !== 1}
            cloneDisabledTitle="Select exactly one activity to clone"
          />
          <ActionIconButton icon={Settings2} onClick={() => setShowSettingsModal(true)} title="Configure columns" />
        </div>
      </div>

      <SaveViewModal
        open={showSaveViewModal}
        onClose={() => setShowSaveViewModal(false)}
        users={users}
        queryJson={saveViewQueryJson}
        columnsJson={{ version: 1, visibleColumns: selectedColumns }}
      />

      <ActivityFiltersBar
        mode="global"
        q={q}
        workspaceIds={workspaceIds}
        assigneeIds={assigneeIds}
        reporterIds={reporterIds}
        typeKeys={typeKeys}
        statusKeys={statusKeys}
        statusCategories={statusCategories}
        priorityIds={priorityIds}
        labels={labels}
        ff={ff}
        moreFields={moreFields}
        onUpdate={updateUrl}
        workspaces={workspaces}
        users={users}
        types={types}
        statuses={statuses}
        priorities={priorities}
        labelOptions={labelOptions}
        filterFields={filterFields}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption
      />

      {error ? (
        <div style={{ padding: 12, color: '#B42318', fontSize: 13 }}>{error}</div>
      ) : null}

      {useSplitPanel ? (
        <div style={{ ...splitRowStyle, display: 'flex', gridTemplateColumns: undefined }}>
          <div style={{ ...splitLeftStyle, flex: 1, minWidth: 0 }}>
            <div style={tableWrapStyle}>
              <SearchTable
                items={items}
                columns={displayColumns}
                loading={loading}
                sortBy={sortState.by}
                sortOrder={sortState.order}
                onSortChange={handleSortChange}
                selectedIds={selectedIds}
                onSelectionChange={setSelectedIds}
                onRowClick={(id) => setSelectedActivityId(id)}
                onArchiveClick={(id) => {
                  setArchiveRowId(id);
                  setArchiveModalOpen(true);
                }}
                onMoveClick={(id) => openMoveForActivities([id])}
                onCloneClick={openCloneForActivity}
              />
            </div>

            <div style={pagingRowStyle}>
              <div style={{ fontSize: 13, color: '#667085' }}>
                {loading ? 'Loading…' : nextCursor ? 'More results available' : 'End of results'}
              </div>
            </div>
          </div>

          {showRightPanel ? (
            <div style={{ ...splitRightStyle, width: detailPanelWidthPx, flexShrink: 0, position: 'relative' }}>
              <ActivityDetailResizeHandle
                widthPx={detailPanelWidthPx}
                onWidthChange={onDetailWidthChange}
                onWidthCommit={onDetailWidthCommit}
              />
              <ActivityDetailPanel
                activityId={selectedActivityId!}
                onClose={() => setSelectedActivityId(null)}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <div style={tableWrapStyle}>
            <SearchTable
              items={items}
              columns={displayColumns}
              loading={loading}
              sortBy={sortState.by}
              sortOrder={sortState.order}
              onSortChange={handleSortChange}
              selectedIds={selectedIds}
              onSelectionChange={setSelectedIds}
              onRowClick={(id) => setSelectedActivityId(id)}
              onArchiveClick={(id) => {
                setArchiveRowId(id);
                setArchiveModalOpen(true);
              }}
              onMoveClick={(id) => openMoveForActivities([id])}
              onCloneClick={openCloneForActivity}
            />
          </div>

          <div style={pagingRowStyle}>
            <div style={{ fontSize: 13, color: '#667085' }}>
              {loading ? 'Loading…' : nextCursor ? 'More results available' : 'End of results'}
            </div>
          </div>

          {selectedActivityId ? (
            <ActivityDetailModal activityId={selectedActivityId} onClose={() => setSelectedActivityId(null)} />
          ) : null}
        </>
      )}

      {showSettingsModal ? (
        <FieldCustomizationModal
          availableFields={catalogueFields}
          leadingColumns={['Workspace']}
          selectedFields={selectedColumns}
          onSave={(nextCols) => {
            setSelectedColumns(nextCols);
            updateUrl({ cols: nextCols.length ? nextCols.join('|') : null, cursor: null });
          }}
          onClose={() => setShowSettingsModal(false)}
        />
      ) : null}

      <ActivityCloneModal
        activityId={cloneActivityId}
        defaultSummary={cloneSummary}
        defaultDescription={cloneDescription}
        onClose={() => setCloneActivityId(null)}
        onCloned={() => fetchItems(true)}
      />

      <ActivityMoveModal
        open={moveActivityIds.length > 0}
        activityIds={moveActivityIds}
        hierarchy={moveHierarchy}
        preferredWorkspaceId={movePreferredWorkspaceId}
        onClose={() => {
          setMoveActivityIds([]);
          setMoveHierarchy(null);
          setMovePreferredWorkspaceId(null);
        }}
        onMoved={() => {
          setSelectedIds([]);
          appendFeedRef.current = false;
          setFeedCursor(null);
          fetchItems(true);
        }}
      />

      <ConfirmDeleteModal
        isOpen={archiveModalOpen}
        title={archiveTargetCount === 1 ? 'Archive activity?' : `Archive ${archiveTargetCount} items?`}
        requireTypedConfirm={false}
        message="Archived activities move to the workspace Archive and are hidden from search and boards."
        warningBullets={archiveWarningBullets}
        confirmExtraDisabled={archiveImpactLoading}
        itemLabel={archiveTargetLabel}
        confirmButtonLabel={archiveLoading ? 'Archiving…' : 'Archive'}
        loading={archiveLoading}
        onCancel={() => {
          if (archiveLoading) return;
          setArchiveModalOpen(false);
          setArchiveRowId(null);
        }}
        onConfirm={() => void handleArchiveSelected()}
      />
    </div>
  );
}

type Activity = {
  id: string;
  key: string;
  summary: string;
  description?: string | null;
  createdAt?: string;
  updatedAt: string;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  tags?: unknown;
  priorityOption?: { id: string; name: string; color?: string | null; key?: string } | null;
  workspace?: { id: string; slug: string; name: string };
  parent?: { id?: string; key?: string; summary?: string | null } | null;
  columnValues?: Record<string, string>;
  activityType: { key: string; name: string; icon?: string; color?: string };
  currentStatus: { key: string; name: string; color?: string; category: string };
  reporter: { id: string; email: string; fullName?: string; avatarFileId?: string | null };
  assignee?: { id: string; email: string; fullName?: string; avatarFileId?: string | null } | null;
  priority?: { key: string; label: string; color: string | null } | null;
  lastActivityAt?: string | null;
  lastActivityType?: string | null;
};

const mobilePageStyle: React.CSSProperties = {
  minWidth: 0,
  minHeight: 0,
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
};

const mobileListScrollStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  WebkitOverflowScrolling: 'touch',
};

const pageStyle: React.CSSProperties = {
  padding: 0,
  height: 'calc(100vh - 56px)', // Layout main uses a 56px topbar row
  display: 'flex',
  flexDirection: 'column',
};

const headerRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '12px 12px',
  borderBottom: '1px solid #EAECF0',
};

const headerRightStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

/** IMP-095-3: align meta line with workspace Activities toolbar (not heavy bold). */
const searchToolbarMetaStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
  fontWeight: 400,
  whiteSpace: 'nowrap',
};

/** Chevron pager — same chrome as workspace `ActivitiesList` pagination buttons. */
const searchPagerBtnStyle: React.CSSProperties = {
  padding: '6px 8px',
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const tableWrapStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  overflowX: 'auto',
  overflowY: 'hidden',
};

const splitRowStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'stretch',
};

const splitLeftStyle: React.CSSProperties = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
};

const splitRightStyle: React.CSSProperties = {
  borderLeft: '1px solid #EAECF0',
  minWidth: 0,
  overflow: 'auto',
  background: 'var(--ng-surface-panel, #fff)',
};

const pagingRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 12px',
  borderTop: '1px solid #EAECF0',
};

const pageSizeSelectStyle: React.CSSProperties = {
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '8px 10px',
  fontSize: 13,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
};

