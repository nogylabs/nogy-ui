import { CheckCircle } from 'lucide-react';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import ActionButton from '../../../../../shared/components/ActionButton';
import type { CeremonyConfig, ScrumSprint, ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import { DEFAULT_CEREMONY_CONFIG } from '../../lib/ceremony-config';
import CeremonyPhaseCard from '../ceremony/CeremonyPhaseCard';
import CeremonyPhaseHeader from '../ceremony/CeremonyPhaseHeader';
import IncompleteActivitiesModal from '../ceremony/IncompleteActivitiesModal';
import PerformanceReportPhase from '../ceremony/PerformanceReportPhase';
import RetroBoardPhase from '../ceremony/RetroBoardPhase';
import TaskReviewPhase from '../ceremony/TaskReviewPhase';

type Phase = 'intro' | 'taskReview' | 'performance' | 'retro' | 'done';

type Props = {
  sprint: ScrumSprint;
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  config?: CeremonyConfig;
  onClose: () => void;
  onSkipToClose: (rollover: 'next' | 'backlog') => void;
  onCompleteCeremony: (rollover: 'next' | 'backlog') => void | Promise<void>;
};

const PHASE_HEADERS: Record<Exclude<Phase, 'intro' | 'done'>, { title: string; description: string; timerKey?: keyof CeremonyConfig }> = {
  taskReview: {
    title: 'Activities Review',
    description: "Review sprint activities per assignee (open first, then completed)",
    timerKey: 'taskReviewMinutes',
  },
  performance: {
    title: 'Performance Report',
    description: 'Review sprint metrics and achievements',
  },
  retro: {
    title: 'Retrospective',
    description: 'Reflect on what went well and what to improve',
    timerKey: 'retroMinutes',
  },
};

export default function SprintReviewModal({
  sprint,
  tasks,
  team,
  config = DEFAULT_CEREMONY_CONFIG,
  onClose,
  onSkipToClose,
  onCompleteCeremony,
}: Props) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [pendingRollover, setPendingRollover] = useState<'next' | 'backlog'>('backlog');
  const [showSkipIncomplete, setShowSkipIncomplete] = useState(false);

  const sprintTasks = tasks.filter((t) => t.sprintId === sprint.id);
  const incompleteCount = sprintTasks.filter((t) => !t.done && t.status !== 'done').length;

  const overlay: CSSProperties = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.55)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2100,
    padding: 16,
  };
  const panel: CSSProperties = {
    background: 'var(--ng-surface-panel, #fff)',
    borderRadius: 10,
    width: phase === 'intro' || phase === 'done' ? 'min(560px, 96vw)' : 'min(960px, 96vw)',
    maxHeight: '90vh',
    overflow: 'auto',
    padding: 24,
  };

  const phaseHeader = phase !== 'intro' && phase !== 'done' ? PHASE_HEADERS[phase] : null;
  const timerMinutes = phaseHeader?.timerKey != null ? config[phaseHeader.timerKey] : undefined;

  const finishCeremony = async (rollover: 'next' | 'backlog') => {
    await onCompleteCeremony(rollover);
    setPhase('done');
  };

  const dismissCeremony = () => {
    setShowSkipIncomplete(false);
    onClose();
  };

  return (
    <div role="dialog" aria-modal style={overlay}>
      <div style={panel} onClick={(e) => e.stopPropagation()}>
        {phaseHeader && (
          <CeremonyPhaseHeader
            title={phaseHeader.title}
            description={phaseHeader.description}
            timerMinutes={timerMinutes}
          />
        )}

        {phase === 'intro' && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 600 }}>Sprint Review Ceremony</h2>
              <p style={{ margin: 0, fontSize: 14, color: '#667085' }}>
                Let&apos;s review {sprint.name} and celebrate our achievements
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
              <CeremonyPhaseCard
                step={1}
                title="Activities Review"
                durationLabel={`${config.taskReviewMinutes} min`}
                description="Review sprint activities per assignee (open first, then completed)"
                onClick={() => setPhase('taskReview')}
              />
              <CeremonyPhaseCard
                step={2}
                title="Performance Report"
                durationLabel={`${config.performanceMinutes} min`}
                description="Review sprint metrics and achievements"
                onClick={() => setPhase('performance')}
              />
              <CeremonyPhaseCard
                step={3}
                title="Retrospective"
                durationLabel={`${config.retroMinutes} min`}
                description="Reflect on what went well and what to improve"
                onClick={() => setPhase('retro')}
              />
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
              <ActionButton text="Cancel" color="gray" onClick={onClose} />
              <ActionButton text="Skip ceremony" color="gray" onClick={() => setShowSkipIncomplete(true)} />
              <ActionButton text="Start ceremony" color="black" onClick={() => setPhase('taskReview')} />
            </div>
          </>
        )}

        {phase === 'taskReview' && (
          <TaskReviewPhase
            tasks={sprintTasks}
            team={team}
            onNext={(rollover) => {
              setPendingRollover(rollover);
              setPhase('performance');
            }}
            onSkip={() => setPhase('intro')}
          />
        )}

        {phase === 'performance' && (
          <PerformanceReportPhase
            sprint={sprint}
            team={team}
            onNext={() => setPhase('retro')}
            onBack={() => setPhase('taskReview')}
          />
        )}

        {phase === 'retro' && (
          <RetroBoardPhase
            sprintId={sprint.id}
            onBack={() => setPhase('performance')}
            onComplete={() => void finishCeremony(pendingRollover)}
          />
        )}

        {phase === 'done' && (
          <div style={{ textAlign: 'center', padding: 24 }}>
            <span
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: '#12B76A',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <CheckCircle size={32} color="#fff" />
            </span>
            <h3 style={{ fontSize: 20, margin: '0 0 8px' }}>Sprint review complete</h3>
            <p style={{ color: '#667085', marginBottom: 20 }}>Great job team!</p>
            <ActionButton text="Close" color="black" onClick={onClose} />
          </div>
        )}

        {phase !== 'done' && phase !== 'intro' && (
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: 16 }}>
            <ActionButton text="Cancel" color="gray" onClick={dismissCeremony} />
          </div>
        )}

        {showSkipIncomplete && (
          <IncompleteActivitiesModal
            count={incompleteCount}
            onClose={() => setShowSkipIncomplete(false)}
            onContinue={(dest) => {
              setShowSkipIncomplete(false);
              onSkipToClose(dest);
              onClose();
            }}
          />
        )}
      </div>
    </div>
  );
}
