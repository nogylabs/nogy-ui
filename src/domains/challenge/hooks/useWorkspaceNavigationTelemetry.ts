import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { getApiBase } from '../api/challenges.api';
import { PLATFORM_EVENT_TYPES } from '../types/challenge-events';
import { isMobileShellViewport } from '../../../shared/lib/viewportBreakpoints';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

const DEBOUNCE_MS = 5000;

const CATEGORY_EVENTS: Record<string, string> = {
  TODO: PLATFORM_EVENT_TYPES.CATEGORY_TODO_VIEWED,
  IN_PROGRESS: PLATFORM_EVENT_TYPES.CATEGORY_IN_PROGRESS_VIEWED,
  BLOCKED: PLATFORM_EVENT_TYPES.CATEGORY_BLOCKED_VIEWED,
  WAITING: PLATFORM_EVENT_TYPES.CATEGORY_WAITING_VIEWED,
  DONE: PLATFORM_EVENT_TYPES.CATEGORY_DONE_VIEWED,
};

const FILTER_KEYS = ['assigneeIds', 'reporterIds', 'typeKeys', 'statusKeys', 'q', 'duePreset', 'openOnly', 'workspaceIds'];

function eventTypeForPath(pathname: string): string | null {
  if (pathname.includes('/activities')) return PLATFORM_EVENT_TYPES.ACTIVITIES_VIEWED;
  if (pathname.includes('/plan')) return PLATFORM_EVENT_TYPES.PLAN_VIEWED;
  if (pathname.includes('/insights')) return PLATFORM_EVENT_TYPES.INSIGHTS_VIEWED;
  if (pathname.includes('/wiki')) return PLATFORM_EVENT_TYPES.WIKIPAGE_VIEWED;
  return null;
}

function mobileSearchEvents(search: string): string[] {
  const params = new URLSearchParams(search);
  const events: string[] = [];
  const categories = params.get('statusCategories');
  if (categories) {
    for (const part of categories.split(',')) {
      const eventType = CATEGORY_EVENTS[part.trim()];
      if (eventType) events.push(eventType);
    }
  }
  if (FILTER_KEYS.some((key) => params.get(key))) {
    events.push(PLATFORM_EVENT_TYPES.SEARCH_FILTER_APPLIED);
  }
  return events;
}

export function useWorkspaceNavigationTelemetry(enabled: boolean, challengeWorkspaceId?: string | null) {
  const { workspaceId: routeWorkspaceId } = useWorkspaceRouteIds();
  const location = useLocation();
  const lastSent = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!enabled) return;
    const sends: { eventType: string; workspaceId: string }[] = [];
    const routeEvent = routeWorkspaceId ? eventTypeForPath(location.pathname) : null;
    if (routeEvent && routeWorkspaceId) {
      sends.push({ eventType: routeEvent, workspaceId: routeWorkspaceId });
    }

    const workspaceForChallenge = routeWorkspaceId || challengeWorkspaceId || null;
    const openedBoard = /\/whiteboards\/[^/]+/.test(location.pathname) && location.pathname !== '/home/whiteboards';
    if (openedBoard && workspaceForChallenge) {
      sends.push({ eventType: PLATFORM_EVENT_TYPES.WHITEBOARD_OPENED, workspaceId: workspaceForChallenge });
    }
    if (location.pathname === '/home/whiteboards' && challengeWorkspaceId) {
      sends.push({ eventType: PLATFORM_EVENT_TYPES.WHITEBOARDS_VIEWED, workspaceId: challengeWorkspaceId });
    }
    if ((location.pathname === '/account' || location.pathname.startsWith('/account/')) && challengeWorkspaceId) {
      sends.push({ eventType: PLATFORM_EVENT_TYPES.ACCOUNT_VIEWED, workspaceId: challengeWorkspaceId });
    }
    if (location.pathname === '/home/search' && isMobileShellViewport() && challengeWorkspaceId) {
      for (const eventType of mobileSearchEvents(location.search)) {
        sends.push({ eventType, workspaceId: challengeWorkspaceId });
      }
    }

    for (const send of sends) {
      const key = `${send.eventType}:${send.workspaceId}`;
      const now = Date.now();
      if (lastSent.current[key] && now - lastSent.current[key] < DEBOUNCE_MS) continue;
      lastSent.current[key] = now;
      const token = localStorage.getItem('token');
      fetch(`${getApiBase()}/api/platform-events/track`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ eventType: send.eventType, workspaceId: send.workspaceId }),
      }).catch(() => undefined);
    }
  }, [enabled, routeWorkspaceId, challengeWorkspaceId, location.pathname, location.search]);
}
