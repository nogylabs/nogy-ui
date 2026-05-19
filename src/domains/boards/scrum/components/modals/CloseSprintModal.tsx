import type { CSSProperties } from 'react';
import type { ScrumSprint } from '../../lib/scrum-types';
import ActionButton from '../../../../../shared/components/ActionButton';

export default function CloseSprintModal({
  sprint,
  onClose,
  onCloseSprint,
  onCloseWithReview,
}: {
  sprint: ScrumSprint;
  onClose: () => void;
  onCloseSprint: () => void;
  onCloseWithReview: () => void;
}) {
  const pct = sprint.totalTasks > 0 ? Math.round((sprint.completedTasks / sprint.totalTasks) * 100) : 0;
  return (
    <div style={overlay}>
      <div style={panel} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600 }}>Close Sprint</h2>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>{sprint.name}</p>
        <div style={{ background: '#F9FAFB', borderRadius: 8, padding: 16, marginBottom: 20 }}>
          <p style={{ margin: '0 0 8px', fontSize: 14 }}><strong>Goal:</strong> {sprint.goal || '—'}</p>
          <p style={{ margin: '0 0 8px', fontSize: 14 }}><strong>Progress:</strong> {sprint.completedTasks}/{sprint.totalTasks} tasks ({pct}%)</p>
          {sprint.startDate && sprint.endDate && (
            <p style={{ margin: 0, fontSize: 14 }}><strong>Dates:</strong> {sprint.startDate} → {sprint.endDate}</p>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton text="Close Sprint" color="black" onClick={onCloseSprint} />
          <ActionButton text="Close with Review" color="green" onClick={onCloseWithReview} />
        </div>
      </div>
    </div>
  );
}

const overlay: CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 };
const panel: CSSProperties = { background: '#fff', borderRadius: 8, padding: 24, width: 'min(520px, 90vw)' };
