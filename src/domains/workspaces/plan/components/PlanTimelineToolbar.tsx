import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PlanToolbarScale } from './planTimelineUtils';

const SCALE_OPTIONS: { value: PlanToolbarScale; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'year', label: 'Year' },
];

export default function PlanTimelineToolbar({
  scale,
  onScaleChange,
  onPrev,
  onNext,
  onToday,
}: {
  scale: PlanToolbarScale;
  onScaleChange: (s: PlanToolbarScale) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 12px',
        background: 'var(--ng-surface-panel, #fff)',
        border: '1px solid #EAECF0',
        borderRadius: 8,
        boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
      }}
    >
      <button
        type="button"
        aria-label="Pan timeline backward"
        onClick={onPrev}
        style={iconBtn}
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        aria-label="Pan timeline forward"
        onClick={onNext}
        style={iconBtn}
      >
        <ChevronRight size={18} />
      </button>
      <div style={{ width: 1, height: 20, background: '#EAECF0', flexShrink: 0 }} />
      <button type="button" onClick={onToday} style={textBtn}>
        Today
      </button>
      <div style={{ width: 1, height: 20, background: '#EAECF0', flexShrink: 0 }} />
      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#344054' }}>
        <span style={{ whiteSpace: 'nowrap' }}>Scale</span>
        <select
          aria-label="Timeline scale"
          value={scale}
          onChange={(e) => onScaleChange(e.target.value as PlanToolbarScale)}
          style={selectStyle}
        >
          {SCALE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const iconBtn: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 32,
  borderRadius: 6,
  border: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  cursor: 'pointer',
};

const textBtn: CSSProperties = {
  ...iconBtn,
  width: 'auto',
  padding: '0 12px',
  fontSize: 13,
  fontWeight: 600,
};

const selectStyle: CSSProperties = {
  fontSize: 13,
  padding: '6px 8px',
  borderRadius: 6,
  border: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  color: '#101828',
  cursor: 'pointer',
  minWidth: 100,
};
