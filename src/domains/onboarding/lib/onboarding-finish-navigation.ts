import type { NavigateFunction } from 'react-router-dom';
import { workspaceBoardPath } from '../../../shared/lib/kanbanBoardViewerQuery';
import { authenticatedHomePath, isMobileShellViewport } from '../../../shared/lib/viewportBreakpoints';
import { postProvisionOnboardingTasks, postWizardOffBootstrap, type ProvisionResponse } from '../api/onboarding.api';

export type OnboardingFinishPayload = {
  workspaceId: string;
  defaultKanbanBoardId: string | null;
};

export function buildOnboardingBoardPath(payload: OnboardingFinishPayload): string {
  if (payload.workspaceId && payload.defaultKanbanBoardId) {
    return workspaceBoardPath(payload.workspaceId, payload.defaultKanbanBoardId, true);
  }
  if (payload.workspaceId) {
    return `/workspaces/${payload.workspaceId}/activities`;
  }
  return '/home';
}

export function redirectToOnboardingBoard(navigate: NavigateFunction, payload: OnboardingFinishPayload): void {
  navigate(buildOnboardingBoardPath(payload));
}

/** Topbar “Onboarding tasks” — missions board (provision idempotently, then navigate). */
export async function navigateToOnboardingMissionsBoard(navigate: NavigateFunction): Promise<void> {
  const result = await postProvisionOnboardingTasks();
  redirectToOnboardingBoard(navigate, result);
}

/**
 * NG-713 — wizard OFF: server ensures profile, provisions, marks redirect, then navigate.
 * NG-734-P25 / NGB-091 — mobile stays on authenticated own-work Search; desktop opens ONBOARDING Kanban.
 */
export async function runWizardOffFirstLoginBootstrap(
  navigate: NavigateFunction,
): Promise<ProvisionResponse | null> {
  const bootstrap = await postWizardOffBootstrap();
  if (bootstrap.skipped) {
    if (bootstrap.reason === 'ALREADY_REDIRECTED') {
      return null;
    }
    return null;
  }
  if (!bootstrap.workspaceId) {
    return null;
  }
  const result: ProvisionResponse = {
    workspaceId: bootstrap.workspaceId,
    defaultKanbanBoardId: bootstrap.defaultKanbanBoardId ?? null,
    items: [],
  };
  if (isMobileShellViewport()) {
    navigate(authenticatedHomePath(), { replace: true });
  } else {
    redirectToOnboardingBoard(navigate, result);
  }
  return result;
}
