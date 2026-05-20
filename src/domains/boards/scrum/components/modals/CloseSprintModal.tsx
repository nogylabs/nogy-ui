import type { CSSProperties } from 'react';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import ActionButton from '../../../../../shared/components/ActionButton';
import { computeSprintPerformance } from '../../lib/scrum-metrics-calculations';
import SprintPerformanceReportPanel from '../metrics/SprintPerformanceReportPanel';
import type { RolloverTarget } from '../../api/scrum-api';

export default function CloseSprintModal({
  sprint,
  tasks,
  team,
  rolloverTarget,
  onClose,
  onConfirmClose,
  saving = false,
}: {
  sprint: ScrumSprint;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  rolloverTarget: RolloverTarget;
  onClose: () => void;
  onConfirmClose: () => void | Promise<void>;
  saving?: boolean;
}) {
  const performance = computeSprintPerformance(tasks);
  const rolloverLabel = rolloverTarget === 'NEXT_SPRINT' ? 'next planned sprint' : 'backlog';

  return (
    <div style={overlay} onClick={onClose} role="presentation">
      <div style={panel} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600 }}>Close Sprint</h2>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>
          {sprint.name} — review performance, then close. Incomplete work moves to the {rolloverLabel}.
        </p>
        <SprintPerformanceReportPanel
          sprint={sprint}
          performance={performance}
          teamSize={team.length}
          totalTaskCount={tasks.length}
          hideReportHeader
        />
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap' }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} enabled={!saving} />
          <ActionButton text="Close Sprint" color="black" onClick={() => void onConfirmClose()} enabled={!saving} />
        </div>
      </div>
    </div>
  );
}

const overlay: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.55)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2200,
  padding: 16,
};

const panel: CSSProperties = {
  background: '#fff',
  borderRadius: 10,
  padding: 24,
  width: 'min(960px, 96vw)',
  maxHeight: '90vh',
  overflow: 'auto',
};
