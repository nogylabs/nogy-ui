import { ArrowLeft, Settings2, Share2, ChevronDown, ArrowUpDown, Search, ExternalLink, ListTodo, Columns3, BarChart3, RefreshCw } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import type { ScrumViewMode } from '../../scrum/lib/scrum-types';
import UserSelector, { type UserSelectorOption } from '../../../../shared/components/UserSelector';
import ActivityTypeTagSelector, { type ActivityTypeTagOption } from '../../../../shared/components/ActivityTypeTagSelector';
import StatusTagSelector, { type StatusTagOption } from '../../../../shared/components/StatusTagSelector';
import { SortOption, SORT_LABELS } from '../lib/kanban-dnd';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';

const searchInputStyle: CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px 10px 36px',
  fontSize: 13,
  outline: 'none',
};

const filterControlWrapStyle: CSSProperties = {
  minWidth: 160,
  flex: '1 1 160px',
  maxWidth: 220,
};

export interface KanbanToolbarProps {
  boardName: string;
  sortBy: SortOption;
  showSortMenu: boolean;
  onBack: () => void;
  onSortChange: (sort: SortOption) => void;
  onToggleSortMenu: () => void;
  onCloseSortMenu: () => void;
  onSettings: () => void;
  onShare: () => void;
  showBoardAdmin?: boolean;
  boardActivityFilter: string;
  onBoardActivityFilterChange: (value: string) => void;
  /** Same catalog as `/home/search` for users; types/statuses workspace-scoped (NG-604 Ph7). */
  filterUsers: UserSelectorOption[];
  filterTypes: ActivityTypeTagOption[];
  filterStatuses: StatusTagOption[];
  optionsLoading: boolean;
  filterAssigneeIds: string[];
  onFilterAssigneeIdsChange: (ids: string[]) => void;
  filterReporterIds: string[];
  onFilterReporterIdsChange: (ids: string[]) => void;
  filterTypeKeys: string[];
  onFilterTypeKeysChange: (keys: string[]) => void;
  filterStatusKeys: string[];
  onFilterStatusKeysChange: (keys: string[]) => void;
  /** NG-099 Ph2b: pinned “Myself” on assignee/reporter filters only. */
  showMyselfFilterOption?: boolean;
  onOpenInSearch: () => void;
  /** NG-500 / NG-757-P8: Scrum board view tabs (SegmentedTabs like /home workspaces). */
  scrumViewMode?: ScrumViewMode;
  onScrumViewModeChange?: (mode: ScrumViewMode) => void;
  /** Shown to the right of the Scrum tab island when an active sprint exists. */
  onCompleteSprint?: () => void;
  showCompleteSprint?: boolean;
  /** Hide Sort when Active Sprint uses Kanban canvas only — still show for backlog/metrics filtering context. */
  hideSortControl?: boolean;
  toolbarExtra?: ReactNode;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  /** Mobile sync control — same RefreshCw pattern as wiki/search (NG-726-P20). */
  onRefresh?: () => void;
  refreshing?: boolean;
}

export default function KanbanToolbar({
  boardName,
  sortBy,
  showSortMenu,
  onBack,
  onSortChange,
  onToggleSortMenu,
  onCloseSortMenu,
  onSettings,
  onShare,
  showBoardAdmin = true,
  boardActivityFilter,
  onBoardActivityFilterChange,
  filterUsers,
  filterTypes,
  filterStatuses,
  optionsLoading,
  filterAssigneeIds,
  onFilterAssigneeIdsChange,
  filterReporterIds,
  onFilterReporterIdsChange,
  filterTypeKeys,
  onFilterTypeKeysChange,
  filterStatusKeys,
  onFilterStatusKeysChange,
  showMyselfFilterOption = false,
  onOpenInSearch,
  scrumViewMode,
  onScrumViewModeChange,
  onCompleteSprint,
  showCompleteSprint = false,
  hideSortControl = false,
  toolbarExtra,
  hasActiveFilters = false,
  onClearFilters,
  onRefresh,
  refreshing = false,
}: KanbanToolbarProps) {
  const ph = (ready: string) => (optionsLoading ? 'Loading…' : ready);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const showRefresh = Boolean(onRefresh) && isMobileShell;

  return (
    <div style={{ background: 'var(--ng-surface-panel, #fff)', borderBottom: '1px solid #EAECF0', padding: '16px 24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: 0, flex: 1 }}>
          <button
            onClick={onBack}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: '#667085',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: '#111827', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {boardName}
          </h1>
          {showRefresh ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              aria-label="Refresh board"
              style={{
                width: 35,
                height: 35,
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--ng-border, #D0D5DD)',
                borderRadius: 8,
                background: 'var(--ng-surface-panel, #fff)',
                color: 'var(--ng-fg, #344054)',
                cursor: refreshing ? 'wait' : 'pointer',
                opacity: refreshing ? 0.6 : 1,
              }}
            >
              <RefreshCw
                size={14}
                aria-hidden
                style={refreshing ? { animation: 'nogira-spin 0.8s linear infinite' } : undefined}
              />
            </button>
          ) : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {scrumViewMode != null && onScrumViewModeChange && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <SegmentedTabs<ScrumViewMode>
                aria-label="Scrum board views"
                value={scrumViewMode}
                onChange={onScrumViewModeChange}
                showCounts={false}
                items={[
                  { value: 'backlog', label: 'Backlog', icon: ListTodo },
                  { value: 'activeSprint', label: 'Active Sprint', icon: Columns3 },
                  { value: 'metrics', label: 'Metrics', icon: BarChart3 },
                ]}
              />
              {showCompleteSprint && onCompleteSprint ? (
                <ActionButton text="Complete Sprint" color="black" onClick={onCompleteSprint} />
              ) : null}
            </div>
          )}
          {toolbarExtra}
          {!hideSortControl && (
          <div style={{ position: 'relative' }}>
            <button
              onClick={onToggleSortMenu}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                background: 'var(--ng-surface-panel, #fff)',
                border: '1px solid #EAECF0',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#344054',
              }}
            >
              <ArrowUpDown size={16} />
              Sort: {SORT_LABELS[sortBy]}
              <ChevronDown size={16} />
            </button>
            {showSortMenu && (
              <>
                <div
                  style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }}
                  onClick={onCloseSortMenu}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '8px',
                    background: 'var(--ng-surface-panel, #fff)',
                    border: '1px solid #EAECF0',
                    borderRadius: '6px',
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                    zIndex: 1001,
                    minWidth: '160px',
                  }}
                >
                  {Object.entries(SORT_LABELS).map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => onSortChange(key as SortOption)}
                      style={{
                        width: '100%',
                        padding: '8px 12px',
                        background: sortBy === key ? '#F3F4F6' : 'transparent',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: '14px',
                        color: '#344054',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          )}
          {showBoardAdmin ? (
            <>
              <button
                type="button"
                title="Board settings"
                aria-label="Board settings"
                onClick={onSettings}
                style={{ padding: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#667085' }}
              >
                <Settings2 size={20} />
              </button>
              <button
                onClick={onShare}
                style={{ padding: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#667085' }}
              >
                <Share2 size={20} />
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div
        style={{
          marginTop: 14,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexWrap: 'wrap',
          width: '100%',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 200, maxWidth: 400 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#667085',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            value={boardActivityFilter}
            onChange={(e) => onBoardActivityFilterChange(e.target.value)}
            placeholder="Search activities…"
            aria-label="Search activities on this board"
            style={searchInputStyle}
          />
        </div>

        <div style={filterControlWrapStyle}>
          <UserSelector
            users={filterUsers}
            value={filterAssigneeIds}
            onChange={(val) => onFilterAssigneeIdsChange(Array.isArray(val) ? val : val ? [val] : [])}
            placeholder={ph('Any assignee')}
            multiple
            allowClear
            disabled={optionsLoading}
            showMyselfFilterOption={showMyselfFilterOption}
          />
        </div>

        <div style={filterControlWrapStyle}>
          <UserSelector
            users={filterUsers}
            value={filterReporterIds}
            onChange={(val) => onFilterReporterIdsChange(Array.isArray(val) ? val : val ? [val] : [])}
            placeholder={ph('Any reporter')}
            multiple
            allowClear
            disabled={optionsLoading}
            showMyselfFilterOption={showMyselfFilterOption}
          />
        </div>

        <div style={filterControlWrapStyle}>
          <ActivityTypeTagSelector
            types={filterTypes}
            value={filterTypeKeys}
            onChange={onFilterTypeKeysChange}
            placeholder={ph('Any type')}
            multiple
            allowClear
            disabled={optionsLoading}
          />
        </div>

        <div style={filterControlWrapStyle}>
          <StatusTagSelector
            statuses={filterStatuses}
            value={filterStatusKeys}
            onChange={onFilterStatusKeysChange}
            placeholder={ph('Any status')}
            multiple
            allowClear
            disabled={optionsLoading}
          />
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {hasActiveFilters && onClearFilters ? (
            <ActionButton text="Clear filters" color="gray" onClick={onClearFilters} />
          ) : null}
          <ActionButton
            text="Open in Search"
            icon={ExternalLink}
            color="gray"
            onClick={onOpenInSearch}
            title="Open full Search with this workspace and the same filters as the toolbar (assignee, reporter, type, status, text)"
          />
        </div>
      </div>
      {showRefresh ? (
        <style>{`@keyframes nogira-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      ) : null}
    </div>
  );
}
