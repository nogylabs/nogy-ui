import { useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { authHeaders, getApiBase } from '../api/challenges.api';
import { PLATFORM_EVENT_TYPES } from '../types/challenge-events';

const DEBOUNCE_MS = 5000;

function eventTypeForPath(pathname: string): string | null {
  if (pathname.includes('/activities')) return PLATFORM_EVENT_TYPES.ACTIVITIES_VIEWED;
  if (pathname.includes('/plan')) return PLATFORM_EVENT_TYPES.PLAN_VIEWED;
  if (pathname.includes('/insights')) return PLATFORM_EVENT_TYPES.INSIGHTS_VIEWED;
  if (pathname.includes('/wiki')) return PLATFORM_EVENT_TYPES.WIKIPAGE_VIEWED;
  return null;
}

export function useWorkspaceNavigationTelemetry(enabled: boolean) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const location = useLocation();
  const lastSent = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!enabled || !workspaceId) return;
    const eventType = eventTypeForPath(location.pathname);
    if (!eventType) return;

    const key = `${eventType}:${workspaceId}`;
    const now = Date.now();
    if (lastSent.current[key] && now - lastSent.current[key] < DEBOUNCE_MS) return;
    lastSent.current[key] = now;

    fetch(`${getApiBase()}/api/platform-events/track`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ eventType, workspaceId }),
    }).catch(() => undefined);
  }, [enabled, workspaceId, location.pathname]);
}
