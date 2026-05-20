import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addActivitiesToSprint,
  completeSprintApi,
  createBoardSprint,
  fetchBacklogActivities,
  type RolloverTarget,
  fetchBoardSprints,
  fetchSprintActivities,
  fetchStoryPointsFieldId,
  fetchWorkspaceMembers,
  removeActivitiesFromSprint,
  startSprintApi,
  type ApiSprint,
  type ScrumActivityDto,
} from '../api/scrum-api';
import { fetchActivityPickerUsers } from '../../../../shared/lib/activityUserOptions';
import { activityToScrumTask, apiSprintToUi, membersToTeam } from '../lib/scrum-activity-adapter';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';

const apiBase = () => (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL;

export function useScrumBoardData(boardId: string, workspaceId: string) {
  const [sprints, setSprints] = useState<ApiSprint[]>([]);
  const [backlogActivities, setBacklogActivities] = useState<ScrumActivityDto[]>([]);
  const [sprintActivities, setSprintActivities] = useState<ScrumActivityDto[]>([]);
  const [team, setTeam] = useState<ScrumTeamMember[]>([]);
  const [storyPointsFieldId, setStoryPointsFieldId] = useState<string | null>(null);
  const [assigneeOptions, setAssigneeOptions] = useState<UserSelectorOption[]>([]);
  const [assigneePickerUsers, setAssigneePickerUsers] = useState<UserSelectorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSprintApi = useMemo(() => sprints.find((s) => s.status === 'ACTIVE'), [sprints]);
  const planningSprintApi = useMemo(() => sprints.find((s) => s.status === 'PLANNED'), [sprints]);
  const focusSprintApi = activeSprintApi ?? planningSprintApi;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const base = apiBase();
      const [sprintList, backlog, members, spFieldId, pickerUsers] = await Promise.all([
        fetchBoardSprints(boardId),
        fetchBacklogActivities(boardId),
        fetchWorkspaceMembers(workspaceId),
        fetchStoryPointsFieldId(workspaceId),
        fetchActivityPickerUsers(base, workspaceId),
      ]);

      const resolvedSprints = sprintList;

      const focus = resolvedSprints.find((s) => s.status === 'ACTIVE') ?? resolvedSprints.find((s) => s.status === 'PLANNED');
      const sprintActs = focus ? await fetchSprintActivities(focus.id) : [];

      setSprints(resolvedSprints);
      setBacklogActivities(backlog);
      setSprintActivities(sprintActs);
      setTeam(membersToTeam(members));
      setStoryPointsFieldId(spFieldId);
      setAssigneePickerUsers(pickerUsers);
      setAssigneeOptions(
        members.map((m) => ({
          id: m.userId,
          email: m.email,
          fullName: m.fullName ?? undefined,
          avatarFileId: m.avatarFileId,
        })),
      );
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : 'Failed to load scrum board data');
    } finally {
      setLoading(false);
    }
  }, [boardId, workspaceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const uiSprints = useMemo(
    () =>
      sprints.map((s) => {
        const count = s.id === focusSprintApi?.id ? sprintActivities.length : 0;
        return apiSprintToUi(s, count);
      }),
    [sprints, focusSprintApi?.id, sprintActivities.length],
  );

  const activeSprint = uiSprints.find((s) => s.status === 'active');
  const planningSprint = uiSprints.find((s) => s.status === 'planning');
  const focusSprintId = focusSprintApi?.id;

  const backlogTasks = useMemo(
    () => backlogActivities.map((a) => activityToScrumTask(a)),
    [backlogActivities],
  );

  const sprintTasks = useMemo(
    () => sprintActivities.map((a) => activityToScrumTask(a, focusSprintId)),
    [sprintActivities, focusSprintId],
  );

  const addToSprint = useCallback(
    async (activityIds: string[]) => {
      const target = activeSprintApi ?? planningSprintApi;
      if (!target || activityIds.length === 0) return;
      await addActivitiesToSprint(target.id, activityIds);
      await refresh();
    },
    [activeSprintApi, planningSprintApi, refresh],
  );

  const removeFromSprint = useCallback(
    async (activityIds: string[]) => {
      const target = activeSprintApi ?? planningSprintApi;
      if (!target || activityIds.length === 0) return;
      await removeActivitiesFromSprint(target.id, activityIds);
      await refresh();
    },
    [activeSprintApi, planningSprintApi, refresh],
  );

  const createPlannedSprint = useCallback(
    async (data: { name: string; goal: string; startDate: string; endDate: string }) => {
      await createBoardSprint(boardId, {
        name: data.name,
        goal: data.goal,
        startDate: data.startDate,
        endDate: data.endDate,
      });
      await refresh();
    },
    [boardId, refresh],
  );

  const startSprint = useCallback(
    async (data: { name: string; goal: string; startDate: string; endDate: string }) => {
      const target = planningSprintApi;
      if (!target) return;
      await startSprintApi(target.id, { startDate: data.startDate, endDate: data.endDate });
      await refresh();
    },
    [planningSprintApi, refresh],
  );

  const completeSprint = useCallback(
    async (sprintId: string, rolloverTarget: RolloverTarget, withReview = false) => {
      await completeSprintApi(sprintId, { rolloverTarget }, withReview);
      await refresh();
    },
    [refresh],
  );

  return {
    loading,
    error,
    refresh,
    sprints: uiSprints,
    activeSprint,
    planningSprint,
    backlogTasks,
    sprintTasks,
    team,
    storyPointsFieldId,
    assigneeOptions,
    assigneePickerUsers,
    addToSprint,
    removeFromSprint,
    createPlannedSprint,
    startSprint,
    completeSprint,
    apiSprints: sprints,
  };
}
