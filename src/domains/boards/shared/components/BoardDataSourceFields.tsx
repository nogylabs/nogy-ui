import { useEffect, useMemo, useState } from 'react';
import { Filter, Layers, ListFilter } from 'lucide-react';
import ActivityTypeHierarchy, { type ActivityTypeHierarchyLevel } from '../../../../shared/components/ActivityTypeHierarchy';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../../shared/components/ActivityTypeTagSelector';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import SavedFilterSelector, {
  savedFiltersFromListResponse,
  type SavedFilterSelectorOption,
} from '../../../../shared/components/SavedFilterSelector';
import { getToken } from '../../../../shared/lib/auth';
import { listSavedFilters } from '../../../../shared/lib/savedFiltersApi';
import {
  boardDataSourceToApiPayload,
  parseBoardDataSource,
  type BoardDataSourceMode,
  type BoardDataSourceV1,
} from '../lib/board-data-source';
import { getRuntimeApiBase } from '../../../../shared/lib/runtime-api-base';

type ActivityTypeOption = ActivityTypeTagOption & {
  id: string;
  level: number;
  orderIndex: number;
};

function hierarchyLevels(types: ActivityTypeOption[]): ActivityTypeHierarchyLevel[] {
  const levels = new Map<number, { type: ActivityTypeOption }[]>();
  const orderedTypes = [...types].sort((a, b) => a.orderIndex - b.orderIndex || a.name.localeCompare(b.name));
  for (const type of orderedTypes) {
    const assignments = levels.get(type.level);
    if (assignments) assignments.push({ type });
    else levels.set(type.level, [{ type }]);
  }
  return [...levels].map(([level, assignments]) => ({ level, assignments }));
}

type Props = {
  workspaceId: string;
  value: BoardDataSourceV1;
  onChange: (next: BoardDataSourceV1) => void;
  /** Compact layout for create modal */
  compact?: boolean;
};

export function validateBoardDataSourceForSubmit(ds: BoardDataSourceV1): string | null {
  if (ds.mode === 'TYPES' && ds.activityTypeIds.length === 0) {
    return 'Select at least one activity type';
  }
  if (ds.mode === 'FILTER' && !ds.savedFilterId) {
    return 'Select a saved filter';
  }
  return null;
}

export function boardDataSourcePayload(ds: BoardDataSourceV1) {
  return boardDataSourceToApiPayload(ds);
}

export function initialBoardDataSourceFromBoard(board: {
  dataSource?: unknown;
  configuration?: unknown;
}): BoardDataSourceV1 {
  if (board.dataSource) return parseBoardDataSource(board.dataSource);
  return parseBoardDataSource(board.configuration);
}

export default function BoardDataSourceFields({ workspaceId, value, onChange, compact }: Props) {
  const [types, setTypes] = useState<ActivityTypeOption[]>([]);
  const [filters, setFilters] = useState<SavedFilterSelectorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeOptionsError, setTypeOptionsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setTypes([]);
      setTypeOptionsError(false);
      try {
        const token = getToken();
        const base = getRuntimeApiBase();
        const [typesRes, saved] = await Promise.all([
          fetch(`${base}/api/workspaces/${workspaceId}/activity-type-options`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            credentials: 'include',
          }).catch(() => null),
          listSavedFilters().catch(() => ({ owned: [], sharedWithMe: [], allUsers: [] })),
        ]);
        if (cancelled) return;
        if (typesRes?.ok) {
          const rows: unknown = await typesRes.json().catch(() => null);
          if (cancelled) return;
          setTypes(Array.isArray(rows) ? rows.filter((r) => r.id && r.key) : []);
          if (!Array.isArray(rows)) setTypeOptionsError(true);
        } else {
          setTypeOptionsError(true);
        }
        setFilters(savedFiltersFromListResponse(saved));
      } catch {
        if (!cancelled) setTypeOptionsError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const selectedFilter = useMemo(
    () => (value.mode === 'FILTER' ? filters.find((f) => f.id === value.savedFilterId) : undefined),
    [filters, value],
  );

  const filterWorkspaceWarn = useMemo(() => {
    if (!selectedFilter) return null;
    const ids = selectedFilter.queryJson?.workspaceIds;
    if (!ids || ids.length === 0) return null;
    if (!ids.includes(workspaceId)) {
      return 'This filter targets other workspace(s). The board still scopes results to this workspace.';
    }
    return null;
  }, [selectedFilter, workspaceId]);

  const setMode = (mode: BoardDataSourceMode) => {
    if (mode === 'ALL') onChange({ version: 1, mode: 'ALL' });
    else if (mode === 'TYPES') {
      onChange({
        version: 1,
        mode: 'TYPES',
        activityTypeIds: value.mode === 'TYPES' ? value.activityTypeIds : [],
      });
    } else {
      onChange({
        version: 1,
        mode: 'FILTER',
        savedFilterId: value.mode === 'FILTER' ? value.savedFilterId : '',
      });
    }
  };

  const toggleType = (id: string) => {
    if (value.mode !== 'TYPES') return;
    const set = new Set(value.activityTypeIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    onChange({ version: 1, mode: 'TYPES', activityTypeIds: [...set] });
  };

  const showsCreateTypes = compact && value.mode !== 'FILTER' && !loading;
  const selectedIds = value.mode === 'TYPES' ? value.activityTypeIds : [];

  return (
    <div style={{ marginBottom: compact ? 16 : 20 }}>
      <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 8 }}>
        Data source
      </label>
      <p style={{ margin: '0 0 10px', fontSize: 12, color: '#667085', lineHeight: 1.45 }}>
        Choose which activities appear on this board. Filtering is applied by the server.
      </p>
      <SegmentedTabs<BoardDataSourceMode>
        aria-label="Board data source"
        showCounts={false}
        value={value.mode}
        onChange={setMode}
        items={[
          { value: 'ALL', label: 'All', icon: Layers },
          { value: 'TYPES', label: 'Types', icon: ListFilter },
          { value: 'FILTER', label: 'Filter', icon: Filter },
        ]}
        style={{ marginBottom: 12, flexWrap: 'wrap' }}
      />

      {loading ? (
        <div style={{ fontSize: 12, color: '#98A2B3' }}>Loading options…</div>
      ) : null}

      {showsCreateTypes && (typeOptionsError || types.length === 0) ? (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--ng-fg-muted, #667085)' }}>
          {typeOptionsError ? 'Workspace activity types could not be loaded.' : 'No activity types in this workspace.'}
        </p>
      ) : null}
      {showsCreateTypes && types.length > 0 && value.mode === 'ALL' ? (
        <ActivityTypeHierarchy levels={hierarchyLevels(types)} />
      ) : null}
      {showsCreateTypes && types.length > 0 && value.mode === 'TYPES' ? (
        <ActivityTypeTagSelector
          types={types}
          value={types.filter(({ id }) => selectedIds.includes(id)).map(({ key }) => key)}
          onChange={(keys) => onChange({
            version: 1,
            mode: 'TYPES',
            activityTypeIds: types.filter(({ key }) => keys.includes(key)).map(({ id }) => id),
          })}
          placeholder="Select activity types"
          multiple
          maxResults={types.length}
          dropdownInFlow
        />
      ) : null}
      {value.mode === 'TYPES' && !compact ? (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            maxHeight: 160,
            overflowY: 'auto',
            padding: 8,
            border: '1px solid #EAECF0',
            borderRadius: 8,
            background: '#FAFAFA',
          }}
        >
          {types.length === 0 ? (
            <span style={{ fontSize: 12, color: '#667085' }}>No activity types in this workspace</span>
          ) : (
            types.map((t) => {
              const on = value.activityTypeIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleType(t.id)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 6,
                    border: `1px solid ${on ? '#111827' : '#D0D5DD'}`,
                    background: on ? '#111827' : '#fff',
                    color: on ? '#fff' : '#344054',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {t.name}
                </button>
              );
            })
          )}
        </div>
      ) : null}

      {value.mode === 'FILTER' ? (
        <div>
          <SavedFilterSelector
            filters={filters}
            value={value.savedFilterId || null}
            onChange={(id) =>
              onChange({ version: 1, mode: 'FILTER', savedFilterId: id || '' })
            }
            defaultRecentLimit={5}
          />
          {filterWorkspaceWarn ? (
            <div
              style={{
                marginTop: 8,
                padding: 10,
                background: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: 6,
                fontSize: 12,
                color: '#92400E',
              }}
            >
              {filterWorkspaceWarn}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
