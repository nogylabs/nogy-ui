import type { MISSION_STEPS } from './challenge-step-copy';

export type ChallengeMissionKey = (typeof MISSION_STEPS)[number]['key'];

/** Display copy for the admin guide. Scoring still uses nogira-core challenge-scoring.constants.ts. */
export const CHALLENGE_SCORE_FORMULA = {
  points: 'points = round(base × multiplier)',
  multiplier: 'multiplier = clamp(seconds remaining / step seconds + 1, 1, 2)',
  once: 'Each action scores once per player. Another one is saved and adds no points.',
};

export const CHALLENGE_SCORE_EVENTS: {
  stepKey: ChallengeMissionKey;
  label: string;
  basePoints: number;
}[] = [
  { stepKey: 'COMPLETE_ACTIVITY', label: 'Complete an activity you reported', basePoints: 100 },
  { stepKey: 'CREATE_WIKIPAGE', label: 'Create a wiki page', basePoints: 100 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Activities', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Plan', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Insights', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open a wiki page', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Add a comment', basePoints: 20 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Add an attachment', basePoints: 25 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Edit an activity', basePoints: 15 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Create an activity', basePoints: 30 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Apply a search filter', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open To do', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open In progress', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Blocked', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Waiting', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Done', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Whiteboards', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open a whiteboard', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Open Account', basePoints: 10 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Upload a profile photo', basePoints: 15 },
  { stepKey: 'EXPLORE_WORKSPACE', label: 'Create a personal access token', basePoints: 15 },
];

export const CHALLENGE_PHASE_INDEX: Record<string, number> = {
  MISSION_1_COMPLETE_ACTIVITY: 0,
  MISSION_2_CREATE_WIKIPAGE: 1,
  MISSION_3_EXPLORE_WORKSPACE: 2,
};
