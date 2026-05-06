import type { CSSProperties } from 'react';
import { AlertCircle, AlertTriangle, Clock, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function MyWorkQuickFiltersBar() {
  const navigate = useNavigate();

  const buttonBase: CSSProperties = {
    background: '#fff',
    border: '1px solid #D0D5DD',
    borderRadius: 999,
    padding: '10px 12px',
    cursor: 'pointer',
    color: '#111827',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 800,
  };

  const badgeBase: CSSProperties = {
    borderRadius: 999,
    padding: '2px 8px',
    fontSize: 12,
    fontWeight: 900,
  };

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
          <button type="button" style={buttonBase} onClick={() => navigate('/home/filters')}>
            <Clock size={16} />
            Due today
            <span style={{ ...badgeBase, background: '#FEE2E2', color: '#B91C1C' }}>0</span>
          </button>
          <button type="button" style={buttonBase} onClick={() => navigate('/home/filters')}>
            <AlertTriangle size={16} />
            Overdue
            <span style={{ ...badgeBase, background: '#FEE2E2', color: '#B91C1C' }}>0</span>
          </button>
          <button type="button" style={buttonBase} onClick={() => navigate('/home/filters')}>
            <AlertCircle size={16} />
            Blocked
            <span style={{ ...badgeBase, background: '#DBEAFE', color: '#1D4ED8' }}>0</span>
          </button>
          <button type="button" style={buttonBase} onClick={() => navigate('/home/filters')}>
            <Filter size={16} />
            Waiting on me
            <span style={{ ...badgeBase, background: '#F2F4F7', color: '#344054' }}>0</span>
          </button>
          <button
            type="button"
            style={{ ...buttonBase, borderRadius: 10, padding: '10px 12px' }}
            onClick={() => navigate('/home/filters')}
          >
            View all filters →
          </button>
        </div>
      </div>
    </div>
  );
}

