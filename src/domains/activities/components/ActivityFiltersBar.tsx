import { useMemo, type CSSProperties } from 'react';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import FilterOptionMultiSelector from '../../../shared/components/FilterOptionMultiSelector';
import type { SearchUrlState } from './search/searchUrlState';
import MoreFieldsFilterMenu from './MoreFieldsFilterMenu';
import {
  buildMoreFilterFieldOptions,
  csvMoreFields,
  fieldIdFromMoreToken,
  resolveVisibleMoreFields,
  type FilterableCatalogueField,
} from '../lib/moreFilterFields';
import { encodeFfParam, encodePipeList, parseFfParam, parsePipeList } from '../lib/searchFieldFilters';

export type ActivityFiltersBarMode = 'global' | 'workspace';

export type PriorityFilterOption = {
  id: string;
  key?: string;
  name: string;
  color?: string | null;
};

export type ActivityFiltersBarProps = {
  mode: ActivityFiltersBarMode;
  workspaceId?: string;
  q: string;
  workspaceIds: string;
  assigneeIds: string;
  reporterIds: string;
  typeKeys: string;
  statusKeys: string;
  statusCategories?: string;
  priorityIds?: string;
  labels?: string;
  ff?: string;
  moreFields?: string;
  presentation?: 'inline' | 'sheet';
  onUpdate: (updates: Partial<Record<keyof SearchUrlState, string | null>>) => void;
  workspaces: WorkspaceSelectorOption[];
  users: UserSelectorOption[];
  types: ActivityTypeTagOption[];
  statuses: StatusTagOption[];
  priorities?: PriorityFilterOption[];
  labelOptions?: string[];
  filterFields?: FilterableCatalogueField[];
  optionsLoading: boolean;
  parseCsv: (raw: string | null) => string[];
  csv: (values: string[]) => string;
  showMyselfFilterOption?: boolean;
  enableMoreFields?: boolean;
};

export default function ActivityFiltersBar({
  mode,
  workspaceId,
  q,
  workspaceIds,
  assigneeIds,
  reporterIds,
  typeKeys,
  statusKeys,
  statusCategories = '',
  priorityIds = '',
  labels = '',
  ff = '',
  moreFields = '',
  presentation = 'inline',
  onUpdate,
  workspaces,
  users,
  types,
  statuses,
  priorities = [],
  labelOptions = [],
  filterFields = [],
  optionsLoading,
  parseCsv,
  csv,
  showMyselfFilterOption = false,
  enableMoreFields,
}: ActivityFiltersBarProps) {
  const showMoreFields = enableMoreFields ?? (mode === 'global' && presentation === 'inline');
  const gridCols =
    presentation === 'sheet' ? 'minmax(0, 1fr)' : mode === 'global' ? 'repeat(6, minmax(160px, 1fr))' : 'repeat(5, minmax(160px, 1fr))';
  const activeCategories = statusCategories
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const moreOptions = useMemo(() => buildMoreFilterFieldOptions(filterFields), [filterFields]);
  const fieldById = useMemo(() => new Map(filterFields.map((f) => [f.id, f])), [filterFields]);
  const ffMap = useMemo(() => parseFfParam(ff), [ff]);
  const selectedLabels = useMemo(() => parsePipeList(labels), [labels]);
  const selectedPriorityIds = useMemo(() => parseCsv(priorityIds), [priorityIds, parseCsv]);

  const visibleMore = showMoreFields
    ? resolveVisibleMoreFields({ moreFieldsCsv: moreFields, priorityIds, labels, ff })
    : [];

  const handleMoreFieldsChange = (nextTokens: string[]) => {
    const updates: Partial<Record<keyof SearchUrlState, string | null>> = {
      moreFields: nextTokens.length ? csvMoreFields(nextTokens) : null,
      cursor: null,
    };
    if (!nextTokens.includes('priority')) updates.priorityIds = null;
    if (!nextTokens.includes('labels')) updates.labels = null;

    const keptFieldIds = new Set(
      nextTokens.map(fieldIdFromMoreToken).filter((id): id is string => Boolean(id)),
    );
    const nextFf: Record<string, string[]> = {};
    for (const [fieldId, values] of Object.entries(ffMap)) {
      if (keptFieldIds.has(fieldId)) nextFf[fieldId] = values;
    }
    updates.ff = encodeFfParam(nextFf);
    onUpdate(updates);
  };

  const setFieldFilterValues = (fieldId: string, values: string[]) => {
    const next = { ...ffMap };
    if (values.length === 0) delete next[fieldId];
    else next[fieldId] = values;
    onUpdate({ ff: encodeFfParam(next), cursor: null });
  };

  const filtersGrid = (
    <div style={{ ...filtersGridStyle, gridTemplateColumns: gridCols }}>
      <div>
        <div style={filterLabelStyle}>Search</div>
        <input
          value={q}
          onChange={(e) => onUpdate({ q: e.target.value || null, cursor: null })}
          placeholder="Search activities…"
          style={searchInputFluidStyle}
        />
      </div>

      {mode === 'global' || presentation === 'sheet' ? (
        <div>
          <div style={filterLabelStyle}>Workspaces</div>
          {mode === 'workspace' ? (
            <WorkspaceSelector
              workspaces={workspaces}
              value={parseCsv(workspaceIds)[0] || null}
              onChange={(val) =>
                onUpdate({ workspaceIds: typeof val === 'string' && val ? val : null, cursor: null })
              }
              placeholder={optionsLoading ? 'Loading…' : presentation === 'sheet' ? 'All spaces' : 'Change workspace'}
              allowClear={presentation === 'sheet'}
              disabled={optionsLoading}
              presentation={presentation === 'sheet' ? 'sheet' : 'dropdown'}
              sheetTitle="Workspace"
              allOptionLabel="All spaces"
            />
          ) : (
            <WorkspaceSelector
              workspaces={workspaces}
              value={parseCsv(workspaceIds)}
              onChange={(val) =>
                onUpdate({ workspaceIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })
              }
              placeholder={optionsLoading ? 'Loading…' : 'All workspaces'}
              multiple
              allowClear
              disabled={optionsLoading}
              presentation={presentation === 'sheet' ? 'sheet' : 'dropdown'}
              sheetTitle="Workspaces"
            />
          )}
        </div>
      ) : null}

      <div>
        <div style={filterLabelStyle}>Assignees</div>
        <UserSelector
          users={users}
          value={parseCsv(assigneeIds)}
          onChange={(val) => onUpdate({ assigneeIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })}
          placeholder={optionsLoading ? 'Loading…' : 'Any assignee'}
          multiple
          allowClear
          disabled={optionsLoading}
          maxResults={250}
          showMyselfFilterOption={showMyselfFilterOption}
        />
      </div>

      <div>
        <div style={filterLabelStyle}>Reporters</div>
        <UserSelector
          users={users}
          value={parseCsv(reporterIds)}
          onChange={(val) => onUpdate({ reporterIds: csv(Array.isArray(val) ? val : val ? [val] : []), cursor: null })}
          placeholder={optionsLoading ? 'Loading…' : 'Any reporter'}
          multiple
          allowClear
          disabled={optionsLoading}
          maxResults={250}
          showMyselfFilterOption={showMyselfFilterOption}
        />
      </div>

      <div>
        <div style={filterLabelStyle}>Types</div>
        <ActivityTypeTagSelector
          types={types}
          value={parseCsv(typeKeys)}
          onChange={(val) => onUpdate({ typeKeys: csv(val), cursor: null })}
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
          onChange={(val) => onUpdate({ statusKeys: csv(val), statusCategories: null, cursor: null })}
          placeholder={optionsLoading ? 'Loading…' : 'Any status'}
          multiple
          allowClear
          disabled={optionsLoading}
        />
      </div>

      {visibleMore.includes('labels') ? (
        <div>
          <div style={filterLabelStyle}>Labels</div>
          <FilterOptionMultiSelector
            options={labelOptions.map((label) => ({ id: label, label }))}
            value={selectedLabels}
            onChange={(vals) => onUpdate({ labels: encodePipeList(vals), cursor: null })}
            placeholder={optionsLoading ? 'Loading…' : 'Any label'}
            disabled={optionsLoading}
          />
        </div>
      ) : null}

      {visibleMore.includes('priority') ? (
        <div>
          <div style={filterLabelStyle}>Priority</div>
          <FilterOptionMultiSelector
            options={priorities.map((p) => ({ id: p.id, label: p.name, color: p.color }))}
            value={selectedPriorityIds}
            onChange={(vals) => onUpdate({ priorityIds: csv(vals), cursor: null })}
            placeholder={optionsLoading ? 'Loading…' : 'Any priority'}
            disabled={optionsLoading}
          />
        </div>
      ) : null}

      {visibleMore
        .map(fieldIdFromMoreToken)
        .filter((id): id is string => Boolean(id))
        .map((fieldId) => {
          const field = fieldById.get(fieldId);
          if (!field) return null;
          const isUser = field.type === 'USER_SINGLE' || field.type === 'USER_MULTI';
          if (isUser) {
            return (
              <div key={fieldId}>
                <div style={filterLabelStyle}>{field.name}</div>
                <UserSelector
                  users={users}
                  value={ffMap[fieldId] || []}
                  onChange={(val) =>
                    setFieldFilterValues(fieldId, Array.isArray(val) ? val : val ? [val] : [])
                  }
                  placeholder={optionsLoading ? 'Loading…' : `Any ${field.name.toLowerCase()}`}
                  multiple
                  allowClear
                  disabled={optionsLoading}
                  maxResults={250}
                  showMyselfFilterOption={showMyselfFilterOption}
                />
              </div>
            );
          }
          const optionItems = (field.options || []).map((o) => ({
            id: o.id,
            label: o.label,
            color: o.color,
          }));
          return (
            <div key={fieldId}>
              <div style={filterLabelStyle}>{field.name}</div>
              <FilterOptionMultiSelector
                options={optionItems}
                value={ffMap[fieldId] || []}
                onChange={(vals) => setFieldFilterValues(fieldId, vals)}
                placeholder={optionsLoading ? 'Loading…' : `Any ${field.name.toLowerCase()}`}
                disabled={optionsLoading || optionItems.length === 0}
              />
            </div>
          );
        })}
    </div>
  );

  return (
    <div style={presentation === 'sheet' ? sheetRowStyle : filtersRowStyle}>
      {activeCategories.length > 0 ? (
        <div style={categoryNoticeStyle}>
          <span>Category: {activeCategories.join(', ')}</span>
          <button type="button" onClick={() => onUpdate({ statusCategories: null, cursor: null })} style={clearCategoryStyle}>
            Clear
          </button>
        </div>
      ) : null}
      {showMoreFields ? (
        <div style={filtersBarWithMoreStyle}>
          <div style={{ flex: 1, minWidth: 0 }}>{filtersGrid}</div>
          <div style={moreFieldsAnchorStyle}>
            <MoreFieldsFilterMenu
              options={moreOptions}
              selectedTokens={visibleMore}
              onChange={handleMoreFieldsChange}
            />
          </div>
        </div>
      ) : (
        filtersGrid
      )}
    </div>
  );
}

const filtersRowStyle: CSSProperties = {
  padding: '12px 12px',
  borderBottom: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
};

const filtersBarWithMoreStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 12,
};

const moreFieldsAnchorStyle: CSSProperties = {
  flexShrink: 0,
  paddingTop: 22,
};

const filtersGridStyle: CSSProperties = {
  display: 'grid',
  gap: 10,
};

const filterLabelStyle: CSSProperties = {
  fontSize: 12,
  fontWeight: 800,
  color: '#475467',
  marginBottom: 6,
};

const sheetRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  padding: 16,
  background: 'var(--ng-surface-panel, #fff)',
};

const categoryNoticeStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  color: '#344054',
  fontSize: 13,
  fontWeight: 600,
};

const clearCategoryStyle: CSSProperties = {
  border: 0,
  background: 'transparent',
  color: '#344054',
  fontSize: 13,
  fontWeight: 700,
  cursor: 'pointer',
};

const searchInputFluidStyle: CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  outline: 'none',
};
