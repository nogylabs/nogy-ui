import type { ScrumTask, ScrumTeamMember } from './scrum-types';

export const UNASSIGNED_REVIEW_MEMBER_ID = '__unassigned__';

export function isTaskUnassigned(task: ScrumTask): boolean {
  return !task.assigneeId || task.assigneeName === 'Unassigned';
}

export function taskMatchesReviewMember(task: ScrumTask, member: ScrumTeamMember): boolean {
  if (member.id === UNASSIGNED_REVIEW_MEMBER_ID) return isTaskUnassigned(task);
  if (task.assigneeId && member.userId) return task.assigneeId === member.userId;
  return task.assigneeName === member.name;
}

/** Members (and optional Unassigned bucket) that have at least one sprint activity in scope. */
export function buildTaskReviewRoster(tasks: ScrumTask[], team: ScrumTeamMember[]): ScrumTeamMember[] {
  const roster: ScrumTeamMember[] = [];
  if (tasks.some(isTaskUnassigned)) {
    roster.push({
      id: UNASSIGNED_REVIEW_MEMBER_ID,
      name: 'Unassigned',
      role: 'Sprint activities',
    });
  }
  for (const member of team) {
    if (tasks.some((t) => !isTaskUnassigned(t) && taskMatchesReviewMember(t, member))) {
      roster.push(member);
    }
  }
  return roster;
}

function isTaskCompleteForReview(task: ScrumTask, completedIds: Set<string>): boolean {
  return completedIds.has(task.id) || !!task.done;
}

/** Open activities first; completed below, newest completion first. */
export function sortTasksForMemberReview(tasks: ScrumTask[], completedIds: Set<string>): ScrumTask[] {
  const open = tasks.filter((t) => !isTaskCompleteForReview(t, completedIds));
  const done = tasks.filter((t) => isTaskCompleteForReview(t, completedIds));
  done.sort((a, b) => {
    const ta = a.completedAt ? Date.parse(a.completedAt) : 0;
    const tb = b.completedAt ? Date.parse(b.completedAt) : 0;
    if (tb !== ta) return tb - ta;
    return a.key.localeCompare(b.key);
  });
  return [...open, ...done];
}
