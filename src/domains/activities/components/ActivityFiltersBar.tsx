import type { CSSProperties } from 'react';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../shared/components/StatusTagSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import type { SearchUrlState } from './search/searchUrlState';

export type ActivityFiltersBarMode = 'global' | 'workspace';

export type ActivityFiltersBarProps = {
  mode: ActivityFiltersBarMode;
  /** Required when mode is `workspace` (for options scoping only). */
  workspaceId?: string;
  q: string;
  workspaceIds: string;
  assigneeIds: string;
  reporterIds: string;
  typeKeys: string;
  statusKeys: string;
  statusCategories?: string;
  presentation?: 'inline' | 'sheet';
  onUpdate: (updates: Partial<Record<keyof SearchUrlState, string | null>>) => void;
  workspaces: WorkspaceSelectorOption[];
  users: UserSelectorOption[];
  types: ActivityTypeTagOption[];
  statuses: StatusTagOption[];
  optionsLoading: boolean;
  parseCsv: (raw: string | null) => string[];
  csv: (values: string[]) => string;
  showMyselfFilterOption?: boolean;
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
  presentation = 'inline',
  onUpdate,
  workspaces,
  users,
  types,
  statuses,
  optionsLoading,
  parseCsv,
  csv,
  showMyselfFilterOption = false,
}: ActivityFiltersBarProps) {
  const gridCols =
    presentation === 'sheet' ? 'minmax(0, 1fr)' : mode === 'global' ? 'repeat(6, minmax(160px, 1fr))' : 'repeat(5, minmax(160px, 1fr))';
  const activeCategories = statusCategories
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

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
                value={parseCsv(workspaceIds)[0] || workspaceId || null}
                onChange={(val) =>
                  onUpdate({ workspaceIds: typeof val === 'string' && val ? val : null, cursor: null })
                }
                placeholder={optionsLoading ? 'Loading…' : 'Change workspace'}
                allowClear={false}
                disabled={optionsLoading}
                presentation={presentation === 'sheet' ? 'sheet' : 'dropdown'}
                sheetTitle="Workspace"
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
      </div>
    </div>
  );
}

const filtersRowStyle: CSSProperties = {
  padding: '12px 12px',
  borderBottom: '1px solid #EAECF0',
  background: '#fff',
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
  background: '#fff',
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
