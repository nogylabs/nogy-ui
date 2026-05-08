import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Filter, FilterX, Search as SearchIcon, Settings } from 'lucide-react';
import ActivityDetailModal from '../components/ActivityDetailModal';
import ActivityDetailPanel from '../components/ActivityDetailPanel';
import FieldCustomizationModal from '../components/FieldCustomizationModal';
import SearchTable from '../components/search/SearchTable';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import { useSearchUrlState } from '../components/search/useSearchUrlState';
import type { SavedFilterQueryV1 } from '../../../shared/lib/savedFiltersApi';
import SaveViewModal from '../components/SaveViewModal';

export default function Search() {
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

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [users, setUsers] = useState<UserSelectorOption[]>([]);
  const [types, setTypes] = useState<ActivityTypeTagOption[]>([]);
  const [statuses, setStatuses] = useState<StatusTagOption[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const nextPageCacheRef = useRef<Record<string, { items: Activity[]; nextCursor: string | null }>>({});

  const { q, sort, pageSize, cursor, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys } = url;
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
    return url.toString();
  }, [baseApi, q, sort, pageSize, cursor, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys]);

  const optionsUrl = useMemo(() => {
    const url = new URL(`${baseApi}/api/search/options`);
    return url.toString();
  }, [baseApi]);

  const exportUrl = useMemo(() => {
    const url = new URL(`${baseApi}/api/search/export`);
    url.searchParams.set('format', 'csv');
    if (q) url.searchParams.set('q', q);
    if (sort) url.searchParams.set('sort', sort);
    if (workspaceIds) url.searchParams.set('workspaceIds', workspaceIds);
    if (assigneeIds) url.searchParams.set('assigneeIds', assigneeIds);
    if (reporterIds) url.searchParams.set('reporterIds', reporterIds);
    if (typeKeys) url.searchParams.set('typeKeys', typeKeys);
    if (statusKeys) url.searchParams.set('statusKeys', statusKeys);
    return url.toString();
  }, [baseApi, q, sort, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys]);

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
  }, [q, sort, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys]);

  // Clear selection when query changes (filters/search/sort/page size).
  useEffect(() => {
    setSelectedIds([]);
  }, [q, sort, pageSize, workspaceIds, assigneeIds, reporterIds, typeKeys, statusKeys]);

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
    try {
      const token = localStorage.getItem('token');
      const exportRequestUrl = new URL(exportUrl);
      if (selectedIds.length > 0) exportRequestUrl.searchParams.set('ids', selectedIds.join(','));

      const res = await fetch(exportRequestUrl.toString(), {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `search-export.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(a);
    } catch (e) {
      // Keep silent (same pattern as existing export helper); console is enough for MVP0.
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

  const SPLIT_PANEL_MIN_WIDTH_PX = 960;
  const useSplitPanel = typeof window !== 'undefined' && window.innerWidth >= SPLIT_PANEL_MIN_WIDTH_PX;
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
      cursor: null,
    });

  return (
    <div style={pageStyle}>
      <div style={headerRowStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <SearchIcon size={18} style={{ color: '#111827' }} />
          <div style={{ fontSize: 18, fontWeight: 900, color: '#111827' }}>Search</div>
        </div>

        <div style={headerRightStyle}>
          <div style={{ fontSize: 13, color: '#475467', fontWeight: 700, whiteSpace: 'nowrap' }}>
            {typeof totalCount === 'number' ? `${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${totalCount.toLocaleString()}` : '—'}
          </div>

          <div style={{ fontSize: 13, color: '#475467', fontWeight: 700, whiteSpace: 'nowrap' }}>
            Page {pageIndex.toLocaleString()} of {totalPages ? totalPages.toLocaleString() : '—'}
          </div>

          <select value={pageSize} onChange={(e) => handlePageSizeChange(e.target.value)} style={pageSizeSelectStyle} aria-label="Page size">
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="200">200</option>
          </select>

          <ActionButton text="Prev" color="gray" enabled={cursorBackStack.length > 0} onClick={handlePrevPage} />
          <ActionButton text="Next" color="gray" enabled={Boolean(nextCursor)} onClick={handleNextPage} />

          <ActionButton text="Reset filters" icon={FilterX} color="gray" enabled onClick={handleResetFilters} />

          <ActionButton text="Save view" icon={Filter} color="gray" enabled onClick={() => setShowSaveViewModal(true)} />
          <ActionButton text="Export" icon={Download} color="gray" enabled onClick={handleExport} title="Export search results to CSV" />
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

      <div style={filtersRowStyle}>
        <div style={filtersGridStyle}>
          <div>
            <div style={filterLabelStyle}>Search</div>
            <input
              value={q}
              onChange={(e) => updateUrl({ q: e.target.value || null, cursor: null })}
              placeholder="Search activities…"
              style={searchInputFluidStyle}
            />
          </div>

          <div>
            <div style={filterLabelStyle}>Workspaces</div>
            <WorkspaceSelector
              workspaces={workspaces}
              value={parseCsv(workspaceIds)}
              onChange={(val) => updateUrl({ workspaceIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })}
              placeholder={optionsLoading ? 'Loading…' : 'All workspaces'}
              multiple
              allowClear
              disabled={optionsLoading}
            />
          </div>

          <div>
            <div style={filterLabelStyle}>Assignees</div>
            <UserSelector
              users={users}
              value={parseCsv(assigneeIds)}
              onChange={(val) => updateUrl({ assigneeIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })}
              placeholder={optionsLoading ? 'Loading…' : 'Any assignee'}
              multiple
              allowClear
              disabled={optionsLoading}
            />
          </div>

          <div>
            <div style={filterLabelStyle}>Reporters</div>
            <UserSelector
              users={users}
              value={parseCsv(reporterIds)}
              onChange={(val) => updateUrl({ reporterIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })}
              placeholder={optionsLoading ? 'Loading…' : 'Any reporter'}
              multiple
              allowClear
              disabled={optionsLoading}
            />
          </div>

          <div>
            <div style={filterLabelStyle}>Types</div>
            <ActivityTypeTagSelector
              types={types}
              value={parseCsv(typeKeys)}
              onChange={(val) => updateUrl({ typeKeys: csv(val), cursor: null })}
              placeholder={optionsLoading ? 'Loading…' : 'Any type'}
              multiple
              allowClear
              disabled={optionsLoading}
            />
          </div>

          <div>
            <div style={filterLabelStyle}>Statuses</div>
            <StatusTagSelector
              statuses={statuses}
              value={parseCsv(statusKeys)}
              onChange={(val) => updateUrl({ statusKeys: csv(val), cursor: null })}
              placeholder={optionsLoading ? 'Loading…' : 'Any status'}
              multiple
              allowClear
              disabled={optionsLoading}
            />
          </div>
        </div>
      </div>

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
  updatedAt: string;
  workspace?: { id: string; slug: string; name: string };
  activityType: { key: string; name: string; icon?: string; color?: string };
  currentStatus: { key: string; name: string; color?: string; category: string };
  reporter: { id: string; email: string; fullName?: string };
  assignee?: { id: string; email: string; fullName?: string } | null;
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

const filtersRowStyle: React.CSSProperties = {
  padding: '12px 12px',
  borderBottom: '1px solid #EAECF0',
  background: '#fff',
};

const filtersGridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(160px, 1fr))',
  gap: 10,
};

const filterLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 800,
  color: '#475467',
  marginBottom: 6,
};

const searchInputStyle: React.CSSProperties = {
  width: 320,
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  outline: 'none',
};

const searchInputFluidStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  outline: 'none',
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

