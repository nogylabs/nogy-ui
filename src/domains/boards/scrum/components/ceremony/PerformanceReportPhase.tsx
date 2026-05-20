import { ChevronLeft, ChevronRight } from 'lucide-react';
import ActionButton from '../../../../../shared/components/ActionButton';
import { computeSprintPerformance } from '../../lib/scrum-metrics-calculations';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import SprintPerformanceReportPanel from '../metrics/SprintPerformanceReportPanel';

type Props = {
  sprint: ScrumSprint;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  placeholder?: boolean;
  onNext: () => void;
  onBack: () => void;
};

export default function PerformanceReportPhase({ sprint, tasks, team, placeholder, onNext, onBack }: Props) {
  const performance = computeSprintPerformance(tasks);
  const footer = (
    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
      <ActionButton text="Back" icon={ChevronLeft} color="gray" onClick={onBack} />
      <ActionButton text="Continue to retro" icon={ChevronRight} color="black" onClick={onNext} />
    </div>
  );

  if (placeholder) {
    return (
      <div>
        <p style={{ margin: '0 0 16px', fontSize: 14, color: '#667085', lineHeight: 1.5 }}>
          Server-backed sprint performance metrics are coming in a future release. Continue to the retrospective, or
          skip the ceremony to close the sprint and view a client-side performance summary.
        </p>
        {footer}
      </div>
    );
  }

  return (
    <SprintPerformanceReportPanel
      sprint={sprint}
      performance={performance}
      teamSize={team.length}
      totalTaskCount={tasks.length}
      hideReportHeader
      footer={footer}
    />
  );
}
