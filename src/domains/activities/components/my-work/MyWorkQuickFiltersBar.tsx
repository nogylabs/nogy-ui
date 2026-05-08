import { AlertCircle, AlertTriangle, Clock, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionKpiButton from '../../../../shared/components/ActionKpiButton';

export default function MyWorkQuickFiltersBar() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        background: '#fff',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        padding: 16,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', marginBottom: 2 }}>Quick filters</div>
          <div style={{ fontSize: 12, color: '#667085' }}>Jump to specific views</div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end', flex: '1 1 320px' }}>
          <ActionKpiButton text="Due today" icon={Clock} kpi={0} kpiColor="red" enabled onClick={() => navigate('/home/filters')} />
          <ActionKpiButton text="Overdue" icon={AlertTriangle} kpi={0} kpiColor="red" enabled onClick={() => navigate('/home/filters')} />
          <ActionKpiButton text="Blocked" icon={AlertCircle} kpi={0} kpiColor="blue" enabled onClick={() => navigate('/home/filters')} />
          <ActionKpiButton text="Waiting on me" icon={Filter} kpi={0} kpiColor="gray" enabled onClick={() => navigate('/home/filters')} />
          <ActionButton text="View all filters →" color="gray" enabled onClick={() => navigate('/home/filters')} />
        </div>
      </div>
    </div>
  );
}

