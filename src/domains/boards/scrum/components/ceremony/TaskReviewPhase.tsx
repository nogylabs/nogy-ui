import { CheckCircle, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import ActionButton from '../../../../../shared/components/ActionButton';
import UserBadge from '../../../../../shared/components/UserBadge';
import { fetchValidTransitions, moveActivityToDone } from '../../api/scrum-api';
import type { ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';
import {
  buildTaskReviewRoster,
  sortTasksForMemberReview,
  taskMatchesReviewMember,
} from '../../lib/task-review-utils';
import CeremonyMembersProgress from './CeremonyMembersProgress';
import IncompleteActivitiesModal from './IncompleteActivitiesModal';
import ReviewActivityCard from './ReviewActivityCard';

type Props = {
  tasks: ScrumTask[];
  team: ScrumTeamMember[];
  onNext: (rollover: 'next' | 'backlog') => void;
  onSkip: () => void;
};

export default function TaskReviewPhase({ tasks, team, onNext, onSkip }: Props) {
  const reviewRoster = useMemo(() => buildTaskReviewRoster(tasks, team), [tasks, team]);
  const shuffled = useMemo(() => [...reviewRoster].sort(() => Math.random() - 0.5), [reviewRoster]);
  const [memberIndex, setMemberIndex] = useState(0);
  const [completed, setCompleted] = useState<Set<string>>(() => new Set(tasks.filter((t) => t.done).map((t) => t.id)));
  const [showIncomplete, setShowIncomplete] = useState(false);

  const current = shuffled[memberIndex];
  const memberTasks = useMemo(() => {
    if (!current) return [];
    const scoped = tasks.filter((t) => taskMatchesReviewMember(t, current));
    return sortTasksForMemberReview(scoped, completed);
  }, [tasks, current, completed]);
  const completionPct =
    memberTasks.length > 0
      ? Math.round((memberTasks.filter((t) => completed.has(t.id)).length / memberTasks.length) * 100)
      : 0;

  const markDoneOnServer = async (taskId: string) => {
    const transitions = await fetchValidTransitions(taskId);
    const doneStatus = transitions.find((s) => s.category === 'DONE');
    if (!doneStatus) return;
    const task = tasks.find((t) => t.id === taskId);
    await moveActivityToDone(taskId, doneStatus.id, {
      activityKey: (task as any)?.key,
      activityName: (task as any)?.summary || (task as any)?.name,
      category: 'DONE',
    });
  };

  const toggle = (id: string) => {
    const wasChecked = completed.has(id);
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (!wasChecked) void markDoneOnServer(id);
  };

  const markAllDone = () => {
    const unchecked = memberTasks.filter((t) => !completed.has(t.id) && !t.done);
    if (unchecked.length === 0) return;
    setCompleted((prev) => new Set([...prev, ...unchecked.map((t) => t.id)]));
    void Promise.all(unchecked.map((t) => markDoneOnServer(t.id)));
  };

  const finishOrNext = () => {
    if (memberIndex < shuffled.length - 1) {
      setMemberIndex((i) => i + 1);
      return;
    }
    const incomplete = tasks.filter((t) => !completed.has(t.id) && !t.done);
    if (incomplete.length > 0) setShowIncomplete(true);
    else onNext('backlog');
  };

  if (!current) {
    return (
      <div style={{ textAlign: 'center', padding: 24 }}>
        <p style={{ color: '#667085' }}>No sprint activities to review</p>
        <ActionButton text="Skip" color="gray" onClick={onSkip} />
      </div>
    );
  }

  return (
    <div>
      <CeremonyMembersProgress team={shuffled} tasks={tasks} completedIds={completed} matchMember={taskMatchesReviewMember} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <UserBadge
            email={current.email ?? `${current.name.replace(/\s+/g, '.').toLowerCase()}@nogira.local`}
            fullName={current.name}
            userId={current.userId}
            avatarFileId={current.avatarFileId}
            size={48}
          />
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{current.name}</h3>
            <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>{current.role}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={pillStyle}>
            {memberTasks.filter((t) => completed.has(t.id)).length} / {memberTasks.length} completed
          </span>
          <span style={pillOutline}>
            Member {memberIndex + 1} of {shuffled.length}
          </span>
        </div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 13, color: '#667085' }}>
          <span>Completion progress</span>
          <span style={{ fontWeight: 600, color: '#344054' }}>{completionPct}%</span>
        </div>
        <div style={{ height: 8, background: '#EAECF0', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${completionPct}%`, background: '#12B76A' }} />
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Activities</h4>
        <ActionButton text="Mark all done" icon={CheckCircle} color="gray" onClick={markAllDone} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
        {memberTasks.length === 0 ? (
          <p style={{ fontSize: 13, color: '#98A2B3' }}>No activities assigned to this member</p>
        ) : (
          memberTasks.map((t) => (
            <ReviewActivityCard key={t.id} task={t} checked={completed.has(t.id)} onToggle={() => toggle(t.id)} />
          ))
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
        <ActionButton text="Cancel review" color="gray" onClick={onSkip} />
        <ActionButton
          text={memberIndex < shuffled.length - 1 ? 'Next member' : 'Finish review'}
          icon={ChevronRight}
          color="black"
          onClick={finishOrNext}
        />
      </div>

      {showIncomplete && (
        <IncompleteActivitiesModal
          count={tasks.filter((t) => !completed.has(t.id) && !t.done).length}
          onClose={() => setShowIncomplete(false)}
          onContinue={(dest) => {
            setShowIncomplete(false);
            onNext(dest);
          }}
        />
      )}
    </div>
  );
}

const pillStyle: CSSProperties = {
  fontSize: 12,
  padding: '4px 10px',
  borderRadius: 12,
  background: '#F2F4F7',
  color: '#344054',
  fontWeight: 500,
};

const pillOutline: CSSProperties = {
  ...pillStyle,
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
};
