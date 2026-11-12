import type { CSSProperties } from 'react';
import { Filter, RefreshCw } from 'lucide-react';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { STATUS_CATEGORY_META, type OperationalStatusCategory } from '../../../shared/lib/statusCategory';
import type { SearchUrlState } from './search/searchUrlState';

const CATEGORIES: OperationalStatusCategory[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'WAITING', 'DONE'];

type CategoryTab = 'ALL' | OperationalStatusCategory;

type MobileActivityToolbarProps = {
  q: string;
  statusCategories: string;
  activeFilterCount: number;
  /** Matching total for the current filters — shown only on the active category tab (NG-726-P16). */
  resultTotal?: number | null;
  onUpdate: (updates: Partial<Record<keyof SearchUrlState, string | null>>) => void;
  onOpenFilters: () => void;
  /** Optional refresh control (left of filter) — used on mobile `/home/search` (NG-726-P17). */
  onRefresh?: () => void;
  refreshing?: boolean;
};

function selectedCategories(raw: string): string[] {
  return raw
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
}

export default function MobileActivityToolbar({
  q,
  statusCategories,
  activeFilterCount,
  resultTotal = null,
  onUpdate,
  onOpenFilters,
  onRefresh,
  refreshing = false,
}: MobileActivityToolbarProps) {
  const selected = selectedCategories(statusCategories);
  const tabValue: CategoryTab =
    selected.length === 1 && CATEGORIES.includes(selected[0] as OperationalStatusCategory)
      ? (selected[0] as OperationalStatusCategory)
      : 'ALL';
  const activeCount = typeof resultTotal === 'number' ? resultTotal : undefined;

  return (
    <div style={toolbarStyle}>
      <div style={searchRowStyle}>
        <input
          value={q}
          onChange={(event) => onUpdate({ q: event.target.value || null, cursor: null })}
          placeholder="Search activities…"
          aria-label="Search activities"
          style={searchStyle}
        />
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh results"
            style={{
              ...iconButtonStyle,
              opacity: refreshing ? 0.6 : 1,
              cursor: refreshing ? 'wait' : 'pointer',
            }}
          >
            <RefreshCw size={14} aria-hidden style={refreshing ? { animation: 'nogira-spin 0.8s linear infinite' } : undefined} />
          </button>
        ) : null}
        <button type="button" onClick={onOpenFilters} aria-label="Open filters" style={iconButtonStyle}>
          <Filter size={14} />
          {activeFilterCount > 0 ? <span style={countStyle}>{activeFilterCount}</span> : null}
        </button>
      </div>
      <SegmentedTabs<CategoryTab>
        aria-label="Status category"
        showIcons={false}
        showCounts
        value={tabValue}
        onChange={(next) => {
          onUpdate({
            statusCategories: next === 'ALL' ? null : next,
            statusKeys: null,
            cursor: null,
          });
        }}
        items={[
          { value: 'ALL', label: 'All', count: tabValue === 'ALL' ? activeCount : undefined },
          ...CATEGORIES.map((category) => ({
            value: category,
            label: STATUS_CATEGORY_META[category].label,
            count: tabValue === category ? activeCount : undefined,
          })),
        ]}
        style={{ width: '100%', overflowX: 'auto' }}
      />
      <style>{`@keyframes nogira-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const toolbarStyle: CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 5,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: 12,
  borderBottom: '1px solid var(--ng-border, #EAECF0)',
  background: 'var(--ng-surface-chrome, var(--ng-shell-header, #fff))',
  color: 'var(--ng-fg, #111827)',
};

const searchRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
};

const searchStyle: CSSProperties = {
  minWidth: 0,
  flex: 1,
  border: '1px solid var(--ng-border, #D0D5DD)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 13,
  outline: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  color: 'var(--ng-fg, #111827)',
};

const iconButtonStyle: CSSProperties = {
  position: 'relative',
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
  cursor: 'pointer',
};

const countStyle: CSSProperties = {
  position: 'absolute',
  top: -4,
  right: -4,
  minWidth: 14,
  height: 14,
  borderRadius: 999,
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #FFFFFF)',
  fontSize: 9,
  lineHeight: '14px',
  textAlign: 'center',
};
