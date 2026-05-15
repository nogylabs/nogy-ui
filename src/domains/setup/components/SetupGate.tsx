import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { fetchSetupStatus, type SetupStatus } from '../api/setup.api';

export default function SetupGate({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const s = await fetchSetupStatus();
        if (!cancelled) setStatus(s);
      } catch {
        if (!cancelled) setStatus(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    const id = window.setInterval(load, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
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
