import type { ScrumActivityDto, ApiSprint } from '../api/scrum-api';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from './scrum-types';
import type { WorkspaceMemberRow } from '../api/scrum-api';

function mapActivityTypeKey(key: string): ScrumTask['type'] {
  const k = key.toLowerCase();
  if (k.includes('bug')) return 'bug';
  if (k.includes('story')) return 'story';
  if (k.includes('feature')) return 'feature';
  return 'task';
}

function mapPriority(_activity: ScrumActivityDto): ScrumTask['priority'] {
  return 'medium';
}

export function activityToScrumTask(activity: ScrumActivityDto, sprintId?: string): ScrumTask {
  const assigneeName =
    activity.assignee?.fullName?.trim() ||
    activity.assignee?.email ||
    'Unassigned';

  return {
    id: activity.id,
    key: activity.key,
    canonicalPath: activity.canonicalPath,
    title: activity.summary,
    description: '',
    assigneeName,
    assigneeId: activity.assignee?.id,
    assigneeAvatarFileId: undefined,
    priority: mapPriority(activity),
    storyPoints: activity.storyPoints ?? 0,
    status: activity.currentStatus.key,
    activityTypeKey: activity.activityType.key,
    reporterId: activity.reporter.id,
    sprintId,
    type: mapActivityTypeKey(activity.activityType.key),
    activityTypeIcon: activity.activityType.icon ?? null,
    activityTypeColor: activity.activityType.color ?? null,
    done:
      activity.doneInSprint ??
      activity.currentStatus.category === 'DONE',
    completedAt: activity.completedAt ?? null,
  };
}

export function apiSprintToUi(sprint: ApiSprint, memberCount = 0): ScrumSprint {
  const status: ScrumSprint['status'] =
    sprint.status === 'PLANNED' ? 'planning' : sprint.status === 'ACTIVE' ? 'active' : 'completed';

  return {
    id: sprint.id,
    name: sprint.name,
    goal: sprint.goal ?? '',
    durationWeeks: 2,
    startDate: sprint.startDate ?? undefined,
    endDate: sprint.endDate ?? undefined,
    status,
    completedTasks: 0,
    totalTasks: memberCount,
  };
}

export function membersToTeam(rows: WorkspaceMemberRow[]): ScrumTeamMember[] {
  return rows.map((m, i) => ({
    id: m.userId || `member-${i}`,
    name: m.fullName?.trim() || m.email,
    role: m.role || 'Member',
    userId: m.userId,
    avatarFileId: m.avatarFileId,
    email: m.email,
  }));
}
