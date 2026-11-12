import { useEffect, useState, type CSSProperties } from 'react';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import ActionButton from '../../../../../shared/components/ActionButton';
import { fetchSprintMetrics } from '../../api/scrum-api';
import { apiMetricsToPerformanceSnapshot } from '../../lib/scrum-metrics-adapter';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-types';
import type { RolloverTarget } from '../../api/scrum-api';
import SprintPerformanceReportPanel from '../metrics/SprintPerformanceReportPanel';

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
  const [performance, setPerformance] = useState<SprintPerformanceSnapshot | null>(null);
  const [totalTaskCount, setTotalTaskCount] = useState(tasks.length);
  const [teamSize, setTeamSize] = useState(team.length);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchSprintMetrics(sprint.id)
      .then((dto) => {
        if (cancelled) return;
        setPerformance(apiMetricsToPerformanceSnapshot(dto));
        setTotalTaskCount(dto.totalTaskCount);
        setTeamSize(dto.teamSize);
      })
      .catch(() => {
        if (!cancelled) setPerformance(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sprint.id]);

  const rolloverLabel = rolloverTarget === 'NEXT_SPRINT' ? 'next planned sprint' : 'backlog';

  return (
    <div style={overlay} onClick={onClose} role="presentation">
      <div style={panel} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600 }}>Close Sprint</h2>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085' }}>
          {sprint.name} — review performance, then close. Incomplete work moves to the {rolloverLabel}.
        </p>
        {loading ? (
          <p style={{ fontSize: 14, color: '#667085' }}>Loading performance report…</p>
        ) : performance ? (
          <SprintPerformanceReportPanel
            sprint={sprint}
            performance={performance}
            teamSize={teamSize}
            totalTaskCount={totalTaskCount}
            hideReportHeader
          />
        ) : (
          <p style={{ fontSize: 14, color: '#B42318' }}>Could not load sprint metrics.</p>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap' }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} enabled={!saving} />
          <ActionButton
            text="Close Sprint"
            color="black"
            onClick={() => void onConfirmClose()}
            enabled={!saving && !loading && !!performance}
          />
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
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 10,
  padding: 24,
  width: 'min(960px, 96vw)',
  maxHeight: '90vh',
  overflow: 'auto',
};
