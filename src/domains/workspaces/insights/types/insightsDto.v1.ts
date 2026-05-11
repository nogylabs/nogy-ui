/** NG-016 — mirrors `getWorkspaceInsightsV1` in nogira-core. */
export type InsightsV1 = {
  version: 'insights.v1';
  aggregationTimezone: string;
  excludedActivitiesCount: number;
  dataQualityWarnings: string[];
  attention: {
    blocked: { count: number; examples: { key: string; summary: string; dwellLabel: string }[] };
    aging: { count: number; examples: { key: string; summary: string; dwellLabel: string }[] };
    highPriorityAtRisk: { count: number; examples: { key: string; summary: string; dwellLabel: string }[] };
  };
  deliveryHealth: {
    windowDays: number;
    medianCycleTime: { value: number | null; unit: 'hours' | 'days'; label: string };
    throughput: number;
    medianLeadTime: { value: number | null; unit: 'hours' | 'days'; label: string };
  };
  agingActivities: {
    key: string;
    summary: string;
    statusName: string;
    statusCategory: string;
    statusColor: string | null;
    daysInStatus: number;
  }[];
  statusFlow: {
    statusId: string;
    statusKey: string;
    statusName: string;
    statusCategory: string;
    medianDwellMs: number | null;
    medianDwellLabel: string;
    activityCount: number;
  }[];
  highPriorityActivities: {
    key: string;
    summary: string;
    statusName: string;
    category: string;
    blocked: boolean;
  }[];
  completionTrend: { day: string; completed: number }[];
};
