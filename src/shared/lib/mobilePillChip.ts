import type { CSSProperties } from 'react';
import { MOBILE_STATUS_CHIP } from './statusCategory';

export function mobilePillChipStyle(active: boolean): CSSProperties {
  return {
    flex: '0 0 auto',
    minHeight: MOBILE_STATUS_CHIP.minHeight,
    border: `1px solid ${active ? 'var(--ng-fg, #111827)' : 'var(--ng-border, #D0D5DD)'}`,
    borderRadius: 999,
    padding: MOBILE_STATUS_CHIP.padding,
    background: active ? 'var(--ng-fg, #111827)' : 'var(--ng-surface-panel, #fff)',
    color: active ? 'var(--ng-surface-panel, #fff)' : 'var(--ng-fg, #344054)',
    fontSize: MOBILE_STATUS_CHIP.fontSize,
    fontWeight: MOBILE_STATUS_CHIP.fontWeight,
    cursor: 'pointer',
  };
}
