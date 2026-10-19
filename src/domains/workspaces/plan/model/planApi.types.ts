export type PlanActivityApi = {
  id: string;
  key: string;
  summary: string;
  parentId: string | null;
  activityTypeKey: string;
  activityTypeName: string;
  activityTypeIcon: string;
  activityTypeColor: string;
  statusCategory: string;
  assigneeId: string | null;
  assigneeLabel: string;
  startDate: string | null;
  dueDate: string | null;
  completedAt: string | null;
  /** Parent: % of completed activities in entire subtree below this row; leaf: own completion — see NG-071 Q3.7 / NG-105. */
  innerProgressPct: number;
  children: PlanActivityApi[];
};

export type PlanMilestoneApi = {
  id: string;
  name: string;
  description: string;
  targetDate: string;
  lineColor: string;
};

export type PlanReleaseApi = {
  id: string;
  name: string;
  description: string;
  startDate: string;
  releaseDate: string;
  lineColor: string;
  driver: { id: string; email: string; fullName: string | null } | null;
};

export type PlanBlockEdgeApi = {
  relationshipId?: string;
  sourceActivityId: string;
  targetActivityId: string;
};

export type WorkspacePlanApiV1 = {
  version: 1;
  timelineStart: string;
  timelineEnd: string;
  kpis: {
    /** All workspace activities in the plan tree (not only rows with bars). */
    totalPlan: number;
    todo: number;
    inProgress: number;
    blocked: number;
    waiting: number;
    completed: number;
    overallProgressPct: number;
  };
  activities: PlanActivityApi[];
  milestones: PlanMilestoneApi[];
  releases: PlanReleaseApi[];
  blockEdges?: PlanBlockEdgeApi[];
};
