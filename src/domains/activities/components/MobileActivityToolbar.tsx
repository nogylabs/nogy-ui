import type { CSSProperties } from 'react';
import { Filter } from 'lucide-react';
import { STATUS_CATEGORY_META, type OperationalStatusCategory } from '../../../shared/lib/statusCategory';
import { mobilePillChipStyle } from '../../../shared/lib/mobilePillChip';
import type { SearchUrlState } from './search/searchUrlState';

const CATEGORIES: OperationalStatusCategory[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'WAITING', 'DONE'];

type MobileActivityToolbarProps = {
  q: string;
  statusCategories: string;
  activeFilterCount: number;
  /** Total matching activities for the current filters (NGB-065). */
  resultTotal?: number | null;
  onUpdate: (updates: Partial<Record<keyof SearchUrlState, string | null>>) => void;
  onOpenFilters: () => void;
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
}: MobileActivityToolbarProps) {
  const selected = selectedCategories(statusCategories);

  const toggleCategory = (category: OperationalStatusCategory) => {
    const active = selected.length === 1 && selected[0] === category;
    onUpdate({
      statusCategories: active ? null : category,
      statusKeys: null,
      cursor: null,
    });
  };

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
        <button type="button" onClick={onOpenFilters} aria-label="Open filters" style={filterButtonStyle}>
          <Filter size={14} />
          {activeFilterCount > 0 ? <span style={countStyle}>{activeFilterCount}</span> : null}
        </button>
      </div>
      <div style={chipRowStyle}>
        {CATEGORIES.map((category) => {
          const active = selected.length === 1 && selected[0] === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => toggleCategory(category)}
              style={mobilePillChipStyle(active)}
              aria-pressed={active}
            >
              {STATUS_CATEGORY_META[category].label.toUpperCase()}
            </button>
          );
        })}
        {typeof resultTotal === 'number' ? (
          <span style={totalStyle} aria-label={`${resultTotal} results`}>
            {resultTotal.toLocaleString()}
          </span>
        ) : null}
      </div>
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

const filterButtonStyle: CSSProperties = {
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
  background: '#111827',
  color: '#FFFFFF',
  fontSize: 9,
  lineHeight: '14px',
  textAlign: 'center',
};

const chipRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  overflowX: 'auto',
  paddingBottom: 2,
};

const totalStyle: CSSProperties = {
  flexShrink: 0,
  marginLeft: 4,
  fontSize: 12,
  fontWeight: 600,
  color: '#98A2B3',
  whiteSpace: 'nowrap',
};
