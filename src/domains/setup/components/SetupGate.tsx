import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { fetchSetupStatusLite, type SetupStatus } from '../api/setup.api';

const SETUP_POLL_MS = 5000;

export default function SetupGate({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | undefined;

    const load = async (): Promise<SetupStatus | null> => {
      try {
        const s = await fetchSetupStatusLite();
        if (cancelled) return null;
        setStatus(s);
        if (s.loginEnabled && intervalId !== undefined) {
          window.clearInterval(intervalId);
          intervalId = undefined;
        }
        return s;
      } catch {
        if (!cancelled) setStatus(null);
        return null;
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load().then((s) => {
      if (cancelled || s?.loginEnabled) return;
      intervalId = window.setInterval(() => {
        void load();
      }, SETUP_POLL_MS);
    });

    return () => {
      cancelled = true;
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, [location.pathname]);

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: '#667085' }}>
        Loading…
      </div>
    );
  }

  const onSetupRoute = location.pathname.startsWith('/setup');

  if (status?.loginEnabled) {
    if (onSetupRoute) {
      return <Navigate to="/login" replace />;
    }
    return children ? <>{children}</> : <Outlet />;
  }

  if (!onSetupRoute) {
    return <Navigate to="/setup" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
