import { useEffect, useRef } from 'react';
import {
  LAYOUT_PRESETS,
  LAYOUT_RATIO_MAX,
  LAYOUT_RATIO_MIN,
  layoutColumnCount,
  presetDefaultRatio,
  type LayoutPreset,
} from '../blocks/layout/wiki-layout-contract';

const PRESET_BARS: Record<LayoutPreset, number[]> = {
  '100': [1],
  '50/50': [1, 1],
  '30/70': [0.55, 1.45],
  '70/30': [1.45, 0.55],
  '33/33/33': [1, 1, 1],
};

const PRESET_LABEL: Record<LayoutPreset, string> = {
  '100': '1 column',
  '50/50': '2 columns 50 / 50',
  '30/70': '2 columns 30 / 70',
  '70/30': '2 columns 70 / 30',
  '33/33/33': '3 columns',
};

type Props = {
  preset: LayoutPreset;
  ratio: number | null;
  onSelectPreset: (preset: LayoutPreset) => void;
  onRatioChange: (ratio: number) => void;
  onClose: () => void;
};

/** NG-772-P7 D8/D10 — inline section column picker (sample LayoutPicker + ratio slider). */
export default function WikiLayoutPicker({
  preset,
  ratio,
  onSelectPreset,
  onRatioChange,
  onClose,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && rootRef.current?.contains(target)) return;
      if ((target as Element | null)?.closest?.('[data-wiki-columns-trigger]')) return;
      onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const twoColumns = layoutColumnCount(preset) === 2;
  const effectiveRatio = ratio ?? presetDefaultRatio(preset) ?? 50;

  return (
    <div
      ref={rootRef}
      className="wiki-layout-picker"
      role="dialog"
      aria-label="Section columns"
      onMouseDown={(e) => {
        // Keep editor focus, but never cancel range-thumb drag (NG-772-P11 D29).
        if ((e.target as HTMLElement | null)?.closest?.('input[type="range"]')) return;
        e.preventDefault();
      }}
    >
      <div className="wiki-layout-picker-title">Columns</div>
      <div className="wiki-layout-picker-presets" role="radiogroup" aria-label="Column layout">
        {LAYOUT_PRESETS.map((p) => {
          const active = p === preset && (ratio == null || ratio === presetDefaultRatio(p));
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={active}
              title={PRESET_LABEL[p]}
              aria-label={PRESET_LABEL[p]}
              className={`wiki-layout-picker-preset${active ? ' is-active' : ''}`}
              onClick={() => onSelectPreset(p)}
            >
              <span className="wiki-layout-picker-bars">
                {PRESET_BARS[p].map((size, i) => (
                  <span key={i} style={{ flex: size }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {twoColumns ? (
        <label className="wiki-layout-picker-ratio">
          <span>Resize columns</span>
          <input
            type="range"
            min={LAYOUT_RATIO_MIN}
            max={LAYOUT_RATIO_MAX}
            step={5}
            value={effectiveRatio}
            aria-label="First column width"
            onChange={(e) => onRatioChange(Number(e.target.value))}
          />
          <span className="wiki-layout-picker-ratio-value">
            {effectiveRatio}% / {100 - effectiveRatio}%
          </span>
        </label>
      ) : null}
    </div>
  );
}
