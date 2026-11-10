import { AlertCircle, AlertTriangle, Clock, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionKpiButton from '../../../../shared/components/ActionKpiButton';
import { buildMyWorkQuickFilterSearchUrl } from '../../lib/myWorkSearchUrl';
import { useMyWorkQuickFilterCounts } from '../../hooks/useMyWorkQuickFilterCounts';

export default function MyWorkQuickFiltersBar() {
  const navigate = useNavigate();
  const { counts, loading } = useMyWorkQuickFilterCounts();

  const displayKpi = (value: number) => (loading ? 0 : value);

  return (
    <div
      style={{
        border: '1px solid var(--ng-border, #EAECF0)',
        background: 'var(--ng-surface-panel, #fff)',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        padding: 16,
        color: 'var(--ng-fg, #111827)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--ng-fg, #111827)', marginBottom: 2 }}>Quick filters</div>
          <div style={{ fontSize: 12, color: 'var(--ng-fg-muted, #667085)' }}>Jump to specific views</div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end', flex: '1 1 320px' }}>
          <ActionKpiButton
            text="Due today"
            icon={Clock}
            kpi={displayKpi(counts.dueToday)}
            kpiColor="red"
            enabled
            onClick={() => navigate(buildMyWorkQuickFilterSearchUrl('dueToday'))}
          />
          <ActionKpiButton
            text="Overdue"
            icon={AlertTriangle}
            kpi={displayKpi(counts.overdue)}
            kpiColor="red"
            enabled
            onClick={() => navigate(buildMyWorkQuickFilterSearchUrl('overdue'))}
          />
          <ActionKpiButton
            text="Blocked"
            icon={AlertCircle}
            kpi={displayKpi(counts.blocked)}
            kpiColor="blue"
            enabled
            onClick={() => navigate(buildMyWorkQuickFilterSearchUrl('blocked'))}
          />
          <ActionKpiButton
            text="Waiting on me"
            icon={Filter}
            kpi={displayKpi(counts.waitingOnMe)}
            kpiColor="gray"
            enabled
            onClick={() => navigate(buildMyWorkQuickFilterSearchUrl('waitingOnMe'))}
          />
          <ActionButton text="View all filters →" color="gray" enabled onClick={() => navigate('/home/filters')} />
        </div>
      </div>
    </div>
  );
}
