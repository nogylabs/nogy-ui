import { Archive, ChevronDown, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import ActionButton from '../ActionButton';
import {
  activityActionsMenuItemStyle,
  activityActionsMenuPanelStyle,
  ARCHIVE_ITEM_COLOR,
} from '../../../domains/activities/components/activity-actions-menu.constants';
import { SETTINGS_PAGE_SIZE_OPTIONS } from './useClientTablePage';

export type SettingsBulkMenuAction = {
  key: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Danger/archive accent */
  tone?: 'danger' | 'default';
  icon?: 'archive' | 'delete';
  /**
   * When false, this action can open/run without a row selection (e.g. scope clear).
   * Default true — selection required (NG-737).
   */
  requireSelection?: boolean;
};

type Props = {
  rangeStart: number;
  rangeEnd: number;
  total: number;
  pageIndex: number;
  totalPages: number;
  pageSize: number;
  onPageSizeChange: (n: number) => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Selected row count — Actions enabled when > 0 and menuActions provided */
  selectionCount?: number;
  actionsOpen?: boolean;
  onActionsOpenChange?: (open: boolean) => void;
  menuActions?: SettingsBulkMenuAction[];
  /** Optional controls rendered before pager (e.g. lifecycle tabs) */
  leading?: ReactNode;
};

/** Toolbar: optional leading · Search-style pager · Actions ▾ (NG-737). */
export default function SettingsListControls({
  rangeStart,
  rangeEnd,
  total,
  pageIndex,
  totalPages,
  pageSize,
  onPageSizeChange,
  canPrev,
  canNext,
  onPrev,
  onNext,
  selectionCount = 0,
  actionsOpen = false,
  onActionsOpenChange,
  menuActions,
  leading,
}: Props) {
  const showActions = Boolean(menuActions && menuActions.length > 0);
  const hasAlwaysOnAction = Boolean(
    menuActions?.some((a) => a.requireSelection === false && !a.disabled),
  );
  const actionsEnabled = selectionCount > 0 || hasAlwaysOnAction;
  const visibleMenuActions = (menuActions ?? []).filter((a) => {
    if (a.requireSelection === false) return true;
    return selectionCount > 0;
  });

  return (
    <div style={rowStyle}>
      {leading ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: '1 1 auto', minWidth: 0 }}>
          {leading}
        </div>
      ) : null}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
        <span style={metaStyle}>
          {total === 0
            ? '0–0 of 0'
            : `${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()} of ${total.toLocaleString()}`}
          {total > 0 ? ` · Page ${(pageIndex + 1).toLocaleString()} of ${totalPages.toLocaleString()}` : ''}
        </span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          style={pageSizeSelectStyle}
          aria-label="Page size"
        >
          {SETTINGS_PAGE_SIZE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Previous page"
          disabled={!canPrev}
          onClick={onPrev}
          style={{
            ...pagerBtnStyle,
            opacity: canPrev ? 1 : 0.5,
            cursor: canPrev ? 'pointer' : 'not-allowed',
          }}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          aria-label="Next page"
          disabled={!canNext}
          onClick={onNext}
          style={{
            ...pagerBtnStyle,
            opacity: canNext ? 1 : 0.5,
            cursor: canNext ? 'pointer' : 'not-allowed',
          }}
        >
          <ChevronRight size={16} />
        </button>
        {showActions ? (
          <div style={{ position: 'relative' }}>
            <ActionButton
              text={selectionCount ? `Actions (${selectionCount})` : 'Actions'}
              icon={ChevronDown}
              color="gray"
              enabled={actionsEnabled}
              onClick={() => onActionsOpenChange?.(!actionsOpen)}
              title="Bulk actions"
            />
            {actionsOpen && actionsEnabled ? (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }} onClick={() => onActionsOpenChange?.(false)} />
                <div
                  style={{
                    ...activityActionsMenuPanelStyle,
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: 8,
                    zIndex: 1001,
                  }}
                >
                  {visibleMenuActions.map((a) => {
                    const Icon = a.icon === 'archive' ? Archive : a.icon === 'delete' ? Trash2 : null;
                    const color =
                      a.disabled ? '#98A2B3' : a.tone === 'danger' ? ARCHIVE_ITEM_COLOR : '#111827';
                    return (
                      <button
                        key={a.key}
                        type="button"
                        disabled={a.disabled}
                        style={{
                          ...activityActionsMenuItemStyle,
                          color,
                          cursor: a.disabled ? 'not-allowed' : 'pointer',
                        }}
                        onClick={() => {
                          if (a.disabled) return;
                          onActionsOpenChange?.(false);
                          a.onClick();
                        }}
                      >
                        {Icon ? <Icon size={16} /> : null}
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const rowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  flexWrap: 'wrap',
  width: '100%',
};

const metaStyle: CSSProperties = {
  fontSize: 13,
  color: '#667085',
  whiteSpace: 'nowrap',
};

const pageSizeSelectStyle: CSSProperties = {
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '8px 10px',
  fontSize: 13,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
};

const pagerBtnStyle: CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 10,
  border: '1px solid #D0D5DD',
  background: 'var(--ng-surface-panel, #fff)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#344054',
};
