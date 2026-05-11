/** NG-016 Phase A — sample-parity fixtures from `NoGiraSample (2)/WorkspaceDashboardPage.tsx` */

export const agingActivities = [
  { id: '1', name: 'Implement OAuth login', status: 'In Progress', days: 8 },
  { id: '2', name: 'Fix checkout bug', status: 'In Progress', days: 5 },
  { id: '3', name: 'Refactor API gateway', status: 'In Review', days: 3 },
  { id: '4', name: 'Update UI components', status: 'In Progress', days: 2 },
];

export const workflowData = [
  { status: 'To Do', count: 6, wipLimit: 10 as number | null, color: '#98A2B3' },
  { status: 'In Progress', count: 12, wipLimit: 10 as number | null, color: '#F79009' },
  { status: 'In Review', count: 9, wipLimit: 10 as number | null, color: '#1570EF' },
  { status: 'Blocked', count: 3, wipLimit: null as number | null, color: '#F04438' },
  { status: 'Done', count: 28, wipLimit: null as number | null, color: '#12B76A' },
];

export const highPriorityActivities = [
  { id: '1', name: 'Payment integration failing', status: 'Blocked', risk: 'critical' as const },
  { id: '2', name: 'User onboarding broken', status: 'In Progress', risk: 'warning' as const },
  { id: '3', name: 'Email notifications delayed', status: 'In Review', risk: 'warning' as const },
  { id: '4', name: 'Security vulnerability fix', status: 'To Do', risk: 'critical' as const },
];

export const completionTrend = [
  { id: 'day-1', day: 'Mon', completed: 2 },
  { id: 'day-2', day: 'Tue', completed: 3 },
  { id: 'day-3', day: 'Wed', completed: 4 },
  { id: 'day-4', day: 'Thu', completed: 2 },
  { id: 'day-5', day: 'Fri', completed: 5 },
  { id: 'day-6', day: 'Sat', completed: 1 },
  { id: 'day-7', day: 'Sun', completed: 1 },
];

export const blockedBullets = ['API login failing', 'Payment timeout issue', 'User sync error'];
