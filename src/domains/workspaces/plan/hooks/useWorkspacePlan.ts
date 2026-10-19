import { useCallback, useEffect, useState } from 'react';
import type { WorkspacePlanApiV1 } from '../model/planApi.types';
import { fetchWorkspaceBlockEdges } from '../../../relationships/api/relationships-api';

const base = () => (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL ?? '';

type Capabilities = { canConfigureWorkspace?: boolean };

export function useWorkspacePlan(workspaceId: string | undefined) {
  const [plan, setPlan] = useState<WorkspacePlanApiV1 | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);

  const load = useCallback(async () => {
    if (!workspaceId) {
      setPlan(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { Authorization: `Bearer ${token}` };
    try {
      const [planRes, capRes, blockEdges] = await Promise.all([
        fetch(`${base()}/api/workspaces/${workspaceId}/plan`, { headers }),
        fetch(`${base()}/api/workspaces/${workspaceId}/capabilities`, { headers }),
        fetchWorkspaceBlockEdges(workspaceId).catch(() => []),
      ]);
      if (!planRes.ok) {
        const j = await planRes.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || `Plan failed (${planRes.status})`);
      }
      const data = (await planRes.json()) as WorkspacePlanApiV1;
      setPlan({ ...data, blockEdges });
      if (capRes.ok) {
        setCapabilities((await capRes.json()) as Capabilities);
      } else {
        setCapabilities(null);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load plan');
      setPlan(null);
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const authHeaders = (): HeadersInit => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
    'Content-Type': 'application/json',
  });

  const createMilestone = useCallback(
    async (body: { name: string; description?: string; targetDate: string; lineColor?: string }) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/milestones`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Create milestone failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  const createRelease = useCallback(
    async (body: {
      name: string;
      description?: string;
      startDate: string;
      releaseDate: string;
      lineColor?: string;
      driverId?: string | null;
    }) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/releases`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Create release failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  const updateMilestone = useCallback(
    async (
      milestoneId: string,
      body: { name?: string; description?: string; targetDate?: string; lineColor?: string }
    ) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/milestones/${milestoneId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Update milestone failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  const updateRelease = useCallback(
    async (
      releaseId: string,
      body: {
        name?: string;
        description?: string;
        startDate?: string;
        releaseDate?: string;
        lineColor?: string;
        driverId?: string | null;
      }
    ) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/releases/${releaseId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Update release failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  const deleteMilestone = useCallback(
    async (milestoneId: string) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/milestones/${milestoneId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Delete milestone failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  const deleteRelease = useCallback(
    async (releaseId: string) => {
      if (!workspaceId) return;
      const r = await fetch(`${base()}/api/workspaces/${workspaceId}/plan/releases/${releaseId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { message?: string }).message || 'Delete release failed');
      }
      await load();
    },
    [workspaceId, load]
  );

  return {
    plan,
    loading,
    error,
    reload: load,
    capabilities,
    createMilestone,
    createRelease,
    updateMilestone,
    updateRelease,
    deleteMilestone,
    deleteRelease,
  };
}
