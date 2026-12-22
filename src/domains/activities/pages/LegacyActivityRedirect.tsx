import { activityHref } from '../../../shared/routing/readable-path';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useParams, useLocation, Navigate } from 'react-router-dom';

type ResolveState =
  | { status: 'loading' }
  | { status: 'ready'; canonicalPath?: string; workspaceId: string; activityId: string }
  | { status: 'not-found' };

export default function LegacyActivityRedirect() {
  const location = useLocation();
  const { key } = useParams<{ key: string }>();
  const [state, setState] = useState<ResolveState>({ status: 'loading' });
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';

  useEffect(() => {
    let cancelled = false;

    const resolve = async () => {
      if (!key) {
        if (!cancelled) setState({ status: 'not-found' });
        return;
      }

      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${base}/api/activities/${key}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
          if (!cancelled) setState({ status: 'not-found' });
          return;
        }

        const activity = await response.json();
        if (!cancelled && activity?.workspaceId && activity?.id) {
          setState({ status: 'ready', canonicalPath: activity.canonicalPath, workspaceId: activity.workspaceId, activityId: activity.id });
          return;
        }

        if (!cancelled) setState({ status: 'not-found' });
      } catch (error) {
        if (!cancelled) setState({ status: 'not-found' });
      }
    };

    resolve();

    return () => {
      cancelled = true;
    };
  }, [base, key]);

  if (state.status === 'ready') {
    return <Navigate to={{ pathname: activityHref(state.workspaceId, state.activityId, state.canonicalPath), search: location.search, hash: location.hash }} state={location.state} replace />;
  }

  if (state.status === 'not-found') {
    return <Navigate to="/home" replace />;
  }

  return (
    <div style={loadingStyle}>
      <p>Redirecting activity...</p>
    </div>
  );
}

const loadingStyle: CSSProperties = {
  minHeight: 'calc(100vh - 56px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
