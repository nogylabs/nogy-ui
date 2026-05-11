import { useCallback, useEffect, useState } from 'react';
import type { InsightsV1 } from '../types/insightsDto.v1';

type State =
  | { status: 'idle' | 'loading' }
  | { status: 'ok'; data: InsightsV1 }
  | { status: 'error'; message: string };

export function useWorkspaceInsights(workspaceId: string | undefined) {
  const [state, setState] = useState<State>({ status: 'idle' });

  const load = useCallback(async () => {
    if (!workspaceId) {
      setState({ status: 'idle' });
      return;
    }
    setState({ status: 'loading' });
    const base = (window as unknown as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
      ?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    try {
      const r = await fetch(`${base}/api/workspaces/${workspaceId}/insights`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (r.status === 403 || r.status === 404) {
        const j = await r.json().catch(() => ({}));
        setState({ status: 'error', message: (j as { message?: string }).message || r.statusText });
        return;
      }
      if (!r.ok) {
        setState({ status: 'error', message: 'Failed to load insights' });
        return;
      }
      const data = (await r.json()) as InsightsV1;
      setState({ status: 'ok', data });
    } catch {
      setState({ status: 'error', message: 'Failed to load insights' });
    }
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, reload: load };
}
