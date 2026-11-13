import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addActivitiesToSprint,
  completeSprintApi,
  createBoardSprint,
  deleteSprintApi,
  fetchBacklogActivitiesPage,
  fetchBoardSprints,
  fetchSprintActivities,
  fetchSprintActivitiesPage,
  fetchStoryPointsFieldId,
  fetchWorkspaceMembers,
  removeActivitiesFromSprint,
  startSprintApi,
  type ApiSprint,
  type RolloverTarget,
  type ScrumActivityDto,
} from '../api/scrum-api';
import { fetchActivityPickerUsers } from '../../../../shared/lib/activityUserOptions';
import { activityToScrumTask, apiSprintToUi, membersToTeam } from '../lib/scrum-activity-adapter';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import type { ScrumSprint, ScrumTask, ScrumTeamMember } from '../lib/scrum-types';

const BACKLOG_PAGE_SIZE = 50;
/** Sprint column assignee filter uses paginated API once (no See More in UI). */
const SPRINT_FILTER_FETCH_LIMIT = 100;

const apiBase = () => (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL;

type PageState = {
  items: ScrumActivityDto[];
  total: number;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
};

function emptyPageState(): PageState {
  return { items: [], total: 0, hasMore: false, loading: false, loadingMore: false };
}

function dedupeAppend(prev: ScrumActivityDto[], next: ScrumActivityDto[]): ScrumActivityDto[] {
  const seen = new Set(prev.map((p) => p.id));
  const merged = [...prev];
  for (const row of next) {
    if (!seen.has(row.id)) {
      seen.add(row.id);
      merged.push(row);
    }
  }
  return merged;
}

function assigneeIdsFromList(ids: string[]): string[] {
  return ids.filter(Boolean);
}

export function useScrumBoardData(
  boardId: string,
  workspaceId: string,
  options?: { backlogSearch?: string; toolbarAssigneeIds?: string[] },
) {
  const backlogSearch = options?.backlogSearch?.trim() ?? '';
  const toolbarAssigneeIds = options?.toolbarAssigneeIds ?? [];

  const [sprints, setSprints] = useState<ApiSprint[]>([]);
  const [backlogPage, setBacklogPage] = useState<PageState>(emptyPageState);
  const [sprintPage, setSprintPage] = useState<PageState>(emptyPageState);
  const [team, setTeam] = useState<ScrumTeamMember[]>([]);
  const [storyPointsFieldId, setStoryPointsFieldId] = useState<string | null>(null);
  const [assigneeOptions, setAssigneeOptions] = useState<UserSelectorOption[]>([]);
  const [assigneePickerUsers, setAssigneePickerUsers] = useState<UserSelectorOption[]>([]);
  const [bootLoading, setBootLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const backlogAbortRef = useRef<AbortController | null>(null);
  const sprintAbortRef = useRef<AbortController | null>(null);

  const activeSprintApi = useMemo(() => sprints.find((s) => s.status === 'ACTIVE'), [sprints]);
  const planningSprintApi = useMemo(() => sprints.find((s) => s.status === 'PLANNED'), [sprints]);
  const focusSprintApi = activeSprintApi ?? planningSprintApi;

  const fetchBacklog = useCallback(
    async (offset: number, append: boolean) => {
      backlogAbortRef.current?.abort();
      const controller = new AbortController();
      backlogAbortRef.current = controller;

      if (append) {
        setBacklogPage((p) => ({ ...p, loadingMore: true }));
      } else {
        setBacklogPage((p) => ({ ...p, loading: true, loadingMore: false }));
      }

      try {
        const page = await fetchBacklogActivitiesPage(boardId, {
          limit: BACKLOG_PAGE_SIZE,
          offset,
          search: backlogSearch || undefined,
          assigneeIds: assigneeIdsFromList(toolbarAssigneeIds),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        setBacklogPage((prev) => ({
          items: append ? dedupeAppend(prev.items, page.items) : page.items,
          total: page.total,
          hasMore: page.hasMore,
          loading: false,
          loadingMore: false,
        }));
      } catch (e) {
        if (controller.signal.aborted) return;
        console.error(e);
        setError(e instanceof Error ? e.message : 'Failed to load backlog');
        setBacklogPage((p) => ({ ...p, loading: false, loadingMore: false }));
      }
    },
    [boardId, backlogSearch, toolbarAssigneeIds],
  );

  const fetchSprint = useCallback(
    async (sprintId: string) => {
      sprintAbortRef.current?.abort();
      const controller = new AbortController();
      sprintAbortRef.current = controller;

      setSprintPage((p) => ({ ...p, loading: true, loadingMore: false }));

      const assigneeIds = assigneeIdsFromList(toolbarAssigneeIds);
      const search = backlogSearch || undefined;
      const usePagedFetch = assigneeIds.length > 0 || Boolean(search);

      try {
        if (usePagedFetch) {
          const page = await fetchSprintActivitiesPage(sprintId, {
            limit: SPRINT_FILTER_FETCH_LIMIT,
            offset: 0,
            assigneeIds,
            search,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          setSprintPage({
            items: page.items,
            total: page.total,
            hasMore: false,
            loading: false,
            loadingMore: false,
          });
        } else {
          const items = await fetchSprintActivities(sprintId);
          if (controller.signal.aborted) return;
          setSprintPage({
            items,
            total: items.length,
            hasMore: false,
            loading: false,
            loadingMore: false,
          });
        }
      } catch (e) {
        if (controller.signal.aborted) return;
        console.error(e);
        setError(e instanceof Error ? e.message : 'Failed to load sprint activities');
        setSprintPage((p) => ({ ...p, loading: false, loadingMore: false }));
      }
    },
    [toolbarAssigneeIds, backlogSearch],
  );

  const loadBacklogFirst = useCallback(() => {
    void fetchBacklog(0, false);
  }, [fetchBacklog]);

  const loadBacklogMore = useCallback(() => {
    setBacklogPage((p) => {
      void fetchBacklog(p.items.length, true);
      return { ...p, loadingMore: true };
    });
  }, [fetchBacklog]);

  const loadSprintFirst = useCallback(
    (sprintId: string | undefined) => {
      if (!sprintId) {
        setSprintPage(emptyPageState());
        return;
      }
      void fetchSprint(sprintId);
    },
    [fetchSprint],
  );

  const refreshMeta = useCallback(async () => {
    setBootLoading(true);
    setError(null);
    try {
      const base = apiBase();
      const [sprintList, members, spFieldId, pickerUsers] = await Promise.all([
        fetchBoardSprints(boardId),
        fetchWorkspaceMembers(workspaceId),
        fetchStoryPointsFieldId(workspaceId),
        fetchActivityPickerUsers(base, workspaceId),
      ]);
      setSprints(sprintList);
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
      setError(e instanceof Error ? e.message : 'Failed to load scrum board');
    } finally {
      setBootLoading(false);
    }
  }, [boardId, workspaceId]);

  useEffect(() => {
    void refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    void fetchBacklog(0, false);
  }, [fetchBacklog]);

  useEffect(() => {
    loadSprintFirst(focusSprintApi?.id);
  }, [focusSprintApi?.id, loadSprintFirst, toolbarAssigneeIds, backlogSearch]);

  const uiSprints = useMemo(
    () =>
      sprints.map((s) => {
        const count = s.id === focusSprintApi?.id ? sprintPage.items.length : 0;
        return apiSprintToUi(s, count);
      }),
    [sprints, focusSprintApi?.id, sprintPage.items.length],
  );

  const activeSprint = uiSprints.find((s) => s.status === 'active');
  const planningSprint = uiSprints.find((s) => s.status === 'planning');
  const focusSprintId = focusSprintApi?.id;

  const backlogTasks = useMemo(
    () => backlogPage.items.map((a) => activityToScrumTask(a)),
    [backlogPage.items],
  );

  const sprintTasks = useMemo(
    () => sprintPage.items.map((a) => activityToScrumTask(a, focusSprintId)),
    [sprintPage.items, focusSprintId],
  );

  const patchTaskInLists = useCallback((activityId: string, patch: Partial<ScrumActivityDto>) => {
    const apply = (rows: ScrumActivityDto[]) =>
      rows.map((r) => (r.id === activityId ? { ...r, ...patch } : r));
    setBacklogPage((p) => ({ ...p, items: apply(p.items) }));
    setSprintPage((p) => ({ ...p, items: apply(p.items) }));
  }, []);

  const addToSprint = useCallback(
    async (activityIds: string[]) => {
      const target = activeSprintApi ?? planningSprintApi;
      if (!target || activityIds.length === 0) return;
      const idSet = new Set(activityIds);

      setBacklogPage((p) => ({
        ...p,
        items: p.items.filter((a) => !idSet.has(a.id)),
        total: Math.max(0, p.total - activityIds.length),
      }));

      const added = await addActivitiesToSprint(target.id, activityIds);
      setSprintPage((p) => ({
        ...p,
        items: dedupeAppend(p.items, added),
        total: p.total + added.length,
      }));
    },
    [activeSprintApi, planningSprintApi],
  );

  const removeFromSprint = useCallback(
    async (activityIds: string[]) => {
      const target = activeSprintApi ?? planningSprintApi;
      if (!target || activityIds.length === 0) return;
      const idSet = new Set(activityIds);
      const removedRows = sprintPage.items.filter((a) => idSet.has(a.id));

      setSprintPage((p) => ({
        ...p,
        items: p.items.filter((a) => !idSet.has(a.id)),
        total: Math.max(0, p.total - activityIds.length),
      }));

      await removeActivitiesFromSprint(target.id, activityIds);

      if (removedRows.length > 0) {
        setBacklogPage((p) => ({
          ...p,
          items: dedupeAppend(p.items, removedRows),
          total: p.total + removedRows.length,
        }));
      } else {
        void fetchBacklog(0, false);
      }
    },
    [activeSprintApi, planningSprintApi, sprintPage.items, fetchBacklog],
  );

  const createPlannedSprint = useCallback(
    async (
      data: { name: string; goal: string; startDate: string; endDate: string },
      activityIds?: string[],
    ) => {
      const created = await createBoardSprint(boardId, {
        name: data.name,
        goal: data.goal,
        startDate: data.startDate,
        endDate: data.endDate,
      });
      if (activityIds?.length) {
        const idSet = new Set(activityIds);
        setBacklogPage((p) => ({
          ...p,
          items: p.items.filter((a) => !idSet.has(a.id)),
          total: Math.max(0, p.total - activityIds.length),
        }));
        const added = await addActivitiesToSprint(created.id, activityIds);
        setSprintPage((p) => ({
          ...p,
          items: dedupeAppend(p.items, added),
          total: p.total + added.length,
        }));
      }
      await refreshMeta();
      loadSprintFirst(created.id);
    },
    [boardId, refreshMeta, loadSprintFirst],
  );

  const startSprint = useCallback(
    async (data: { name: string; goal: string; startDate: string; endDate: string }) => {
      const target = planningSprintApi;
      if (!target) return;
      await startSprintApi(target.id, { startDate: data.startDate, endDate: data.endDate });
      await refreshMeta();
      void fetchBacklog(0, false);
      void fetchSprint(target.id);
    },
    [planningSprintApi, refreshMeta, fetchBacklog, fetchSprint],
  );

  const deletePlannedSprint = useCallback(async () => {
    const target = planningSprintApi;
    if (!target) return;
    await deleteSprintApi(target.id);
    setSprintPage(emptyPageState());
    await refreshMeta();
    void fetchBacklog(0, false);
  }, [planningSprintApi, refreshMeta, fetchBacklog]);

  const completeSprint = useCallback(
    async (sprintId: string, rolloverTarget: RolloverTarget, withReview = false) => {
      await completeSprintApi(sprintId, { rolloverTarget }, withReview);
      await refreshMeta();
      void fetchBacklog(0, false);
      loadSprintFirst(focusSprintApi?.id);
    },
    [refreshMeta, fetchBacklog, loadSprintFirst, focusSprintApi?.id],
  );

  const refresh = useCallback(async () => {
    await refreshMeta();
    void fetchBacklog(0, false);
    loadSprintFirst(focusSprintApi?.id);
  }, [refreshMeta, fetchBacklog, loadSprintFirst, focusSprintApi?.id]);

  const loading = bootLoading || backlogPage.loading || sprintPage.loading;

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
    deletePlannedSprint,
    completeSprint,
    apiSprints: sprints,
    backlog: {
      visibleCount: backlogPage.items.length,
      total: backlogPage.total,
      hasMore: backlogPage.hasMore,
      loadingMore: backlogPage.loadingMore,
      loadMore: loadBacklogMore,
    },
    sprint: {
      total: sprintPage.total,
      loading: sprintPage.loading,
    },
    patchTaskInLists,
  };
}
