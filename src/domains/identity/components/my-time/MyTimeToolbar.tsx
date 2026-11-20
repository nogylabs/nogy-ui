import { ChevronLeft, ChevronRight, CalendarDays, List } from 'lucide-react';
import type { MyTimeWorkspaceOption } from '../../../activities/api/activity-time-api';
import type { TimeCalendarPeriod, TimeCalendarViewMode } from '../../../../shared/components/time-calendar';
import WorkspaceSelector, { type WorkspaceSelectorOption } from '../../../../shared/components/WorkspaceSelector';
import SegmentedToggle from '../../../../shared/components/SegmentedToggle';

type Props = {
  workspaces: MyTimeWorkspaceOption[];
  workspaceId: string | null;
  onWorkspaceChange: (id: string | null) => void;
  period: TimeCalendarPeriod;
  onPeriodChange: (p: TimeCalendarPeriod) => void;
  view: TimeCalendarViewMode;
  onViewChange: (v: TimeCalendarViewMode) => void;
  rangeLabel: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
};

export default function MyTimeToolbar({
  workspaces,
  workspaceId,
  onWorkspaceChange,
  period,
  onPeriodChange,
  view,
  onViewChange,
  rangeLabel,
  onPrev,
  onNext,
  onToday,
}: Props) {
  const workspaceOptions: WorkspaceSelectorOption[] = workspaces.map((w) => ({
    id: w.id,
    name: w.name,
    slug: w.key,
    type: 'DEVELOPMENT',
  }));

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <div style={{ minWidth: 200, maxWidth: 280 }}>
          <WorkspaceSelector
            workspaces={workspaceOptions}
            value={workspaceId}
            onChange={onWorkspaceChange}
            allowClear
            allOptionLabel="All workspaces"
            placeholder="All workspaces"
          />
        </div>

        <SegmentedToggle
          aria-label="Period"
          items={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
          ]}
          value={period}
          onChange={onPeriodChange}
        />

        <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
          <button type="button" onClick={onPrev} style={navBtn} aria-label="Previous">
            <ChevronLeft size={16} />
          </button>
          <button type="button" onClick={onToday} style={{ ...navBtn, borderLeft: '1px solid #EAECF0', borderRight: '1px solid #EAECF0', padding: '8px 12px', fontSize: 12, fontWeight: 500, minWidth: 140 }}>
            {rangeLabel}
          </button>
          <button type="button" onClick={onNext} style={navBtn} aria-label="Next">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <SegmentedToggle
        aria-label="View"
        items={[
          { value: 'table', label: 'Table' },
          { value: 'calendar', label: 'Calendar' },
        ]}
        value={view}
        onChange={onViewChange}
      />
    </div>
  );
}

const navBtn: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 8,
  cursor: 'pointer',
  color: '#667085',
  display: 'grid',
  placeItems: 'center',
};