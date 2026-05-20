import type { CeremonyConfig, RetroCard, ScrumSprint, ScrumTask, ScrumTeamMember } from './scrum-types';

export const DEFAULT_CEREMONY_CONFIG: CeremonyConfig = {
  taskReviewMinutes: 15,
  performanceMinutes: 10,
  retroMinutes: 20,
};

export const INITIAL_SPRINTS: ScrumSprint[] = [
  {
    id: 'sprint-1',
    name: 'Sprint 1',
    goal: 'Complete user authentication and dashboard',
    durationWeeks: 2,
    startDate: '2026-04-01',
    endDate: '2026-04-14',
    status: 'completed',
    completedTasks: 12,
    totalTasks: 15,
  },
  {
    id: 'sprint-2',
    name: 'WIPBOARD Sprint 1',
    goal: 'Implement reporting and analytics features',
    durationWeeks: 2,
    startDate: '2026-05-01',
    endDate: '2026-05-15',
    status: 'active',
    completedTasks: 8,
    totalTasks: 20,
  },
  {
    id: 'sprint-3',
    name: 'Sprint 3',
    goal: 'Next sprint planning',
    durationWeeks: 2,
    status: 'planning',
    completedTasks: 0,
    totalTasks: 0,
  },
];

export const INITIAL_TASKS: ScrumTask[] = [
  {
    id: 'DEV-1454',
    key: 'DEV-1454',
    title: 'Export Comment to project',
    description: 'Add export functionality for comments',
    assigneeName: 'Sarah Johnson',
    priority: 'medium',
    storyPoints: 5,
    status: 'backlog',
    type: 'feature',
  },
  {
    id: 'DEV-1455',
    key: 'DEV-1455',
    title: 'Document the project',
    description: 'Create comprehensive project documentation',
    assigneeName: 'Mike Chen',
    priority: 'low',
    storyPoints: 3,
    status: 'backlog',
    type: 'task',
  },
  {
    id: 'DEV-1456',
    key: 'DEV-1456',
    title: 'Integrate Webpack into project',
    description: 'Set up Webpack build configuration',
    assigneeName: 'Emily Davis',
    priority: 'medium',
    storyPoints: 8,
    status: 'backlog',
    type: 'feature',
  },
  {
    id: 'DEV-2001',
    key: 'DEV-2001',
    title: 'Sprint board column mapping',
    description: 'Align SCRUM active sprint with Kanban columns',
    assigneeName: 'Sarah Johnson',
    priority: 'high',
    storyPoints: 5,
    status: 'in-progress',
    sprintId: 'sprint-2',
    type: 'story',
  },
  {
    id: 'DEV-2002',
    key: 'DEV-2002',
    title: 'Ceremony modal flow',
    description: 'Close with review phases',
    assigneeName: 'Mike Chen',
    priority: 'medium',
    storyPoints: 3,
    status: 'todo',
    sprintId: 'sprint-2',
    type: 'task',
  },
  {
    id: 'DEV-2003',
    key: 'DEV-2003',
    title: 'Metrics overview cards',
    description: 'PDF page 7 layout',
    assigneeName: 'Emily Davis',
    priority: 'medium',
    storyPoints: 5,
    status: 'in-review',
    sprintId: 'sprint-2',
    type: 'feature',
  },
  {
    id: 'DEV-2004',
    key: 'DEV-2004',
    title: 'Fix login redirect',
    description: 'Regression from NG-116',
    assigneeName: 'James Wilson',
    priority: 'critical',
    storyPoints: 2,
    status: 'done',
    sprintId: 'sprint-2',
    type: 'bug',
    done: true,
  },
];

export const INITIAL_TEAM: ScrumTeamMember[] = [
  { id: 'u1', userId: 'mock-user-sarah', name: 'Sarah Johnson', email: 'sarah@nogira.local', role: 'Developer' },
  { id: 'u2', userId: 'mock-user-mike', name: 'Mike Chen', email: 'mike@nogira.local', role: 'Developer' },
  { id: 'u3', userId: 'mock-user-emily', name: 'Emily Davis', email: 'emily@nogira.local', role: 'QA' },
  { id: 'u4', userId: 'mock-user-james', name: 'James Wilson', email: 'james@nogira.local', role: 'Tech Lead' },
];

const ASSIGNEE_IDS: Record<string, string> = {
  'Sarah Johnson': 'mock-user-sarah',
  'Mike Chen': 'mock-user-mike',
  'Emily Davis': 'mock-user-emily',
  'James Wilson': 'mock-user-james',
};

export const INITIAL_TASKS_WITH_ASSIGNEES: ScrumTask[] = INITIAL_TASKS.map((t) => ({
  ...t,
  assigneeId: ASSIGNEE_IDS[t.assigneeName],
}));

export function createEmptyRetroCards(): RetroCard[] {
  return [];
}
