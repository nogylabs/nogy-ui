import { useCallback, useEffect, useState } from 'react';
import type { WorkspaceCapabilities } from './workspace-capabilities.types';
import { getRuntimeApiBase } from '../lib/runtime-api-base';

const TTL_MS = 60_000;

type CacheEntry = {
  caps: WorkspaceCapabilities;
  fetchedAt: number;
};

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<WorkspaceCapabilities | undefined>>();

function apiBase(): string {
  return getRuntimeApiBase();
}

export function invalidateWorkspaceCapabilitiesCache(workspaceId?: string): void {
  if (workspaceId) {
    cache.delete(workspaceId);
    inflight.delete(workspaceId);
  } else {
    cache.clear();
    inflight.clear();
  }
}

async function fetchCapabilities(workspaceId: string): Promise<WorkspaceCapabilities | undefined> {
  const token = localStorage.getItem('token');
  const headers: HeadersInit = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(`${apiBase()}/api/workspaces/${workspaceId}/capabilities`, {
    credentials: 'include',
    headers,
  });
  if (!res.ok) {
    return {
      canAccessWorkspaceSettings: false,
      canConfigureWorkspace: false,
      canManageBoards: false,
    };
  }
  return (await res.json()) as WorkspaceCapabilities;
}

function getCachedOrFetch(workspaceId: string, force?: boolean): Promise<WorkspaceCapabilities | undefined> {
  const now = Date.now();
  const hit = cache.get(workspaceId);
  if (!force && hit && now - hit.fetchedAt < TTL_MS) {
    return Promise.resolve(hit.caps);
  }

  let pending = inflight.get(workspaceId);
  if (!pending) {
    pending = fetchCapabilities(workspaceId).then((caps) => {
      inflight.delete(workspaceId);
      if (caps) {
        cache.set(workspaceId, { caps, fetchedAt: Date.now() });
      }
      return caps;
    });
    inflight.set(workspaceId, pending);
  }
  return pending;
}

export type UseWorkspaceCapabilitiesResult = {
  caps: WorkspaceCapabilities | undefined;
  loading: boolean;
  refresh: () => void;
  invalidate: () => void;
};

/** One-shot fetch (uses the same TTL cache as the hook). */
export function loadWorkspaceCapabilities(workspaceId: string): Promise<WorkspaceCapabilities | undefined> {
  return getCachedOrFetch(workspaceId);
}

export function useWorkspaceCapabilities(workspaceId: string | undefined | null): UseWorkspaceCapabilitiesResult {
  const [caps, setCaps] = useState<WorkspaceCapabilities | undefined>(undefined);
  const [loading, setLoading] = useState(Boolean(workspaceId));
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => {
    if (!workspaceId) return;
    invalidateWorkspaceCapabilitiesCache(workspaceId);
    setTick((t) => t + 1);
  }, [workspaceId]);

  const invalidate = useCallback(() => {
    if (!workspaceId) return;
    invalidateWorkspaceCapabilitiesCache(workspaceId);
    setCaps(undefined);
    setTick((t) => t + 1);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) {
      setCaps(undefined);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setCaps(undefined);
    getCachedOrFetch(workspaceId, tick > 0).then((next) => {
      if (!cancelled) {
        setCaps(next);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, tick]);

  useEffect(() => {
    const onWorkspaceChange = () => invalidateWorkspaceCapabilitiesCache();
    window.addEventListener('nogira-workspace-changed', onWorkspaceChange);
    return () => window.removeEventListener('nogira-workspace-changed', onWorkspaceChange);
  }, []);

  return { caps, loading, refresh, invalidate };
}