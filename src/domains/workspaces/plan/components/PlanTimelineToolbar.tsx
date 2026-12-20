import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import type { PlanToolbarScale } from './planTimelineUtils';
import './plan-timeline-toolbar.css';

const SCALE_OPTIONS: { value: PlanToolbarScale; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'year', label: 'Year' },
];

export default function PlanTimelineToolbar({
  scale,
  zoom,
  onScaleChange,
  onZoomIn,
  onZoomOut,
  onPrev,
  onNext,
  onToday,
}: {
  scale: PlanToolbarScale;
  zoom: number;
  onScaleChange: (scale: PlanToolbarScale) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  return (
    <div className="plan-timeline-toolbar">
      <div className="plan-timeline-toolbar__group">
        <ActionIconButton icon={ChevronLeft} onClick={onPrev} title="Pan timeline backward" />
        <ActionIconButton icon={ChevronRight} onClick={onNext} title="Pan timeline forward" />
      </div>
      <ActionButton text="Today" onClick={onToday} />
      <div className="plan-timeline-toolbar__scale">
        <span>Scale</span>
        <select
          aria-label="Timeline scale"
          value={scale}
          onChange={(event) => onScaleChange(event.target.value as PlanToolbarScale)}
        >
          {SCALE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="plan-timeline-toolbar__group">
        <ActionIconButton
          icon={ZoomOut}
          onClick={onZoomOut}
          title="Make timeline columns narrower"
          disabled={zoom <= 0.75}
        />
        <span className="plan-timeline-toolbar__zoom">{Math.round(zoom * 100)}%</span>
        <ActionIconButton
          icon={ZoomIn}
          onClick={onZoomIn}
          title="Make timeline columns wider"
          disabled={zoom >= 2}
        />
      </div>
    </div>
  );
}
