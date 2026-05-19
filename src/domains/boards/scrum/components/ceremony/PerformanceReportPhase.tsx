import { ChevronLeft, ChevronRight } from 'lucide-react';
import ActionButton from '../../../../../shared/components/ActionButton';
import { computeSprintPerformance } from '../../lib/scrum-metrics-calculations';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import SprintPerformanceReportPanel from '../metrics/SprintPerformanceReportPanel';

type Props = {
  sprint: ScrumSprint;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  onNext: () => void;
  onBack: () => void;
};

export default function PerformanceReportPhase({ sprint, tasks, team, onNext, onBack }: Props) {
  const performance = computeSprintPerformance(tasks);

  return (
    <SprintPerformanceReportPanel
      sprint={sprint}
      performance={performance}
      teamSize={team.length}
      totalTaskCount={tasks.length}
      hideReportHeader
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Back" icon={ChevronLeft} color="gray" onClick={onBack} />
          <ActionButton text="Continue to retro" icon={ChevronRight} color="black" onClick={onNext} />
        </div>
      }
    />
  );
}
