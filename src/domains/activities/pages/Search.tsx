import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, Filter, FilterX, Search as SearchIcon, Settings } from 'lucide-react';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import SearchTable from '../components/search/SearchTable';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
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
import type { MobileActivityCardModel } from '../components/mobileActivityCardModel';
import { showToast } from '../../../shared/components/toast';
import { postSearchExportCsv } from '../lib/activity-list-actions';
import type { SavedFilterQueryV1 } from '../../../shared/lib/savedFiltersApi';
import SaveViewModal from '../components/SaveViewModal';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY, MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';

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

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<string[]>(() => ['Workspace', 'Type', 'Key', 'Summary', 'Status', 'Assignee', 'Updated']);
  const [showSaveViewModal, setShowSaveViewModal] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [types, setTypes] = useState<ActivityTypeTagOption[]>([]);
  const [statuses, setStatuses] = useState<StatusTagOption[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const nextPageCacheRef = useRef<Record<string, { items: Activity[]; nextCursor: string | null }>>({});

  const { q, sort, pageSize, cursor, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories } = url;
  const baseApi = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';

  const queryUrl = useMemo(() => {
    const url = new URL(`${baseApi}/api/search`);
    if (q) url.searchParams.set('q', q);
    if (sort) url.searchParams.set('sort', sort);
    if (pageSize) url.searchParams.set('pageSize', pageSize);
    if (cursor) url.searchParams.set('cursor', cursor);
    if (workspaceIds) url.searchParams.set('workspaceIds', workspaceIds);
    if (assigneeIds) url.searchParams.set('assigneeIds', assigneeIds);
    if (reporterIds) url.searchParams.set('reporterIds', reporterIds);
    if (typeKeys) url.searchParams.set('typeKeys', typeKeys);
    if (statusKeys) url.searchParams.set('statusKeys', statusKeys);
    if (statusCategories) url.searchParams.set('statusCategories', statusCategories);
    return url.toString();
  }, [baseApi, q, sort, pageSize, cursor, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories]);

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
        };
        setWorkspaces(Array.isArray(data.workspaces) ? data.workspaces : []);
        setUsers(Array.isArray(data.users) ? data.users : []);
        setTypes(Array.isArray(data.types) ? data.types : []);
        setStatuses(Array.isArray(data.statuses) ? data.statuses : []);
      } catch (e) {
        console.error(e);
        setWorkspaces([]);
        setUsers([]);
        setTypes([]);
        setStatuses([]);
      } finally {
        setOptionsLoading(false);
      }
    };
    void run();
  }, [optionsUrl]);

  // Reset paging history when the query (excluding cursor) changes.
  useEffect(() => {
    setCursorBackStack([]);
    nextPageCacheRef.current = {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, sort, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories]);

  // NG-095 Critical 4: clear selection when filters change — not on cursor-only paging; not on sort-only change.
  useEffect(() => {
    setSelectedIds([]);
  }, [q, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories]);

  const fetchItems = (immediate: boolean) => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const run = async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);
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
        setItems(data.items || []);
        setNextCursor(data.nextCursor ?? null);
        setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : null);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setError(e?.message || 'Failed to load search results');
      } finally {
        setLoading(false);
      }
    };

    if (immediate) void run();
    else debounceRef.current = window.setTimeout(run, 300);
  };

  useEffect(() => {
    // Debounced (300ms) + cancellation to avoid flicker/races/stale results.
    fetchItems(false);
    return () => abortRef.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryUrl]);

  const displayColumns = useMemo(() => selectedColumns, [selectedColumns]);

  const handleExport = async () => {
    if (selectedIds.length === 0) return;
    try {
      await postSearchExportCsv(selectedIds);
    } catch (e) {
      console.error(e);
    }
  };

  const sortState = useMemo(() => parseSortValue(sort), [sort]);

  const saveViewQueryJson: SavedFilterQueryV1 = useMemo(() => {
    return {
      version: 1,
      q: q || '',
      workspaceIds: parseCsv(workspaceIds),
      typeKeys: parseCsv(typeKeys),
      statusKeys: parseCsv(statusKeys),
      assigneeIds: parseCsv(assigneeIds),
      reporterIds: parseCsv(reporterIds),
      sort: { field: sortState.by, direction: sortState.order },
      pageSize: pageSize ? Number(pageSize) : 50,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, workspaceIds, typeKeys, statusKeys, assigneeIds, reporterIds, sortState.by, sortState.order, pageSize]);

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
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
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
      assigneeIds: null,
      reporterIds: null,
      typeKeys: null,
      statusKeys: null,
      statusCategories: null,
      cursor: null,
    });

  const activeFilterCount = [workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys, statusCategories].filter(Boolean).length;
  const mobileCards: MobileActivityCardModel[] = items.map((activity) => ({
    id: activity.id,
    key: activity.key,
    summary: activity.summary,
    description: activity.description,
    createdAt: activity.createdAt,
    workspace: activity.workspace,
    parent: activity.parent,
    currentStatus: activity.currentStatus,
    assignee: activity.assignee,
    priority: activity.priority,
  }));
  const hasMobileFilters = Boolean(q || activeFilterCount);

  if (isMobileShell) {
    return (
      <div style={mobilePageStyle}>
        <MobileActivityToolbar
          q={q}
          statusCategories={statusCategories}
          activeFilterCount={activeFilterCount}
          onUpdate={updateUrl}
          onOpenFilters={() => setFiltersOpen(true)}
        />
        <MobileActivityList
          items={mobileCards}
          loading={loading}
          error={error}
          emptyTitle={hasMobileFilters ? 'No matching activities' : 'No activities yet'}
          emptyMessage={hasMobileFilters ? 'Try adjusting filters or clear the search query.' : 'Create an activity to get started.'}
          showWorkspace
          pageLabel={
            typeof totalCount === 'number'
              ? `${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${totalCount.toLocaleString()}`
              : 'Activities'
          }
          canPrev={cursorBackStack.length > 0}
          canNext={Boolean(nextCursor)}
          onPrev={handlePrevPage}
          onNext={handleNextPage}
          onOpen={(activity) => {
            if (!activity.workspace?.id) return;
            navigate(`/workspaces/${activity.workspace.id}/activities/${activity.key}`);
          }}
        />
        <MobileActivityCreateFab onClick={() => setCreateOpen(true)} />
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
          <ActionIconButton icon={Settings} onClick={() => setShowSettingsModal(true)} title="Configure columns" />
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
        onUpdate={updateUrl}
        workspaces={workspaces}
        users={users}
        types={types}
        statuses={statuses}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption
      />

      {error ? (
        <div style={{ padding: 12, color: '#B42318', fontSize: 13 }}>{error}</div>
      ) : null}

      {useSplitPanel ? (
        <div style={{ ...splitRowStyle, gridTemplateColumns: showRightPanel ? '1fr 520px' : '1fr' }}>
          <div style={splitLeftStyle}>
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
              />
            </div>

            <div style={pagingRowStyle}>
              <div style={{ fontSize: 13, color: '#667085' }}>
                {loading ? 'Loading…' : nextCursor ? 'More results available' : 'End of results'}
              </div>
            </div>
          </div>

          {showRightPanel ? (
            <div style={splitRightStyle}>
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
          availableFields={[]}
          selectedFields={selectedColumns}
          onSave={(cols) => setSelectedColumns(cols)}
          onClose={() => setShowSettingsModal(false)}
        />
      ) : null}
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
  workspace?: { id: string; slug: string; name: string };
  parent?: { id?: string; key?: string; summary?: string | null } | null;
  activityType: { key: string; name: string; icon?: string; color?: string };
  currentStatus: { key: string; name: string; color?: string; category: string };
  reporter: { id: string; email: string; fullName?: string; avatarFileId?: string | null };
  assignee?: { id: string; email: string; fullName?: string; avatarFileId?: string | null } | null;
  priority?: { key: string; label: string; color: string | null } | null;
};

const mobilePageStyle: React.CSSProperties = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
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
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const tableWrapStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'hidden',
};

const splitRowStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: '1fr 520px',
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
  background: '#fff',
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
  background: '#fff',
  color: '#344054',
};

