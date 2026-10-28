import { useCallback, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  fetchSetupStatusLite,
  hasInstallJustCompleted,
  hasSetupSession,
  SetupNetworkError,
  type SetupStatus,
} from '../api/setup.api';
import { INSTALL_COPY } from '../content/install-wizard-copy';
import ServerUnavailableScreen from './ServerUnavailableScreen';
import DatabaseUnavailableScreen from './DatabaseUnavailableScreen';
import SetupConfiguringScreen from './SetupConfiguringScreen';

const SETUP_POLL_MS = 5000;

type GateMode =
  | 'loading'
  | 'ready'
  | 'setup'
  | 'configuring'
  | 'unavailable'
  | 'database-unavailable'
  | 'install-session-offline';

function isInitializedDatabaseOutage(s: SetupStatus): boolean {
  if (s.loginEnabled) return false;
  if (s.instanceInitialized === true && (s.state === 'DB_INVALID' || s.state === 'DB_REQUIRED' || s.state === 'RECOVERY_MODE')) {
    return true;
  }
  if (s.setupCompleted === true && (s.state === 'DB_INVALID' || s.state === 'DB_REQUIRED')) {
    return true;
  }
  return false;
}

export default function SetupGate({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [mode, setMode] = useState<GateMode>('loading');
  const [retryKey, setRetryKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const s = await fetchSetupStatusLite();
      setStatus(s);
      if (s.loginEnabled) {
        if (hasInstallJustCompleted() && location.pathname.startsWith('/setup')) {
          setMode('setup');
          return s;
        }
        setMode('ready');
        return s;
      }
      if (isInitializedDatabaseOutage(s)) {
        setMode('database-unavailable');
        return s;
      }
      if (s.setupInProgress && !hasSetupSession()) {
        setMode('configuring');
        return s;
      }
      setMode('setup');
      return s;
    } catch (e) {
      setStatus(null);
      if (hasSetupSession() || hasInstallJustCompleted()) {
        setMode('install-session-offline');
      } else {
        setMode('unavailable');
      }
      if (!(e instanceof SetupNetworkError)) {
        // treat any status-lite failure without session as Core unreachable
      }
      return null;
    }
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | undefined;

    void load().then((s) => {
      if (cancelled) return;
      if (s?.loginEnabled && !hasInstallJustCompleted()) return;
      intervalId = window.setInterval(() => {
        void load();
      }, SETUP_POLL_MS);
    });

    return () => {
      cancelled = true;
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [load, retryKey]);

  const onRetry = () => {
    setMode('loading');
    setRetryKey((k) => k + 1);
  };

  if (mode === 'loading') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: '#667085' }}>
        Loading…
      </div>
    );
  }

  if (mode === 'unavailable') {
    return <ServerUnavailableScreen onRetry={onRetry} errorCode={INSTALL_COPY.defaultErrorCode} />;
  }

  if (mode === 'database-unavailable') {
    return (
      <DatabaseUnavailableScreen
        onRetry={onRetry}
        errorCode={status?.errorCode || INSTALL_COPY.defaultErrorCode}
        message={status?.message}
      />
    );
  }

  if (mode === 'configuring') {
    return <SetupConfiguringScreen onRetry={onRetry} />;
  }

  const onSetupRoute = location.pathname.startsWith('/setup');

  if (mode === 'ready' && status?.loginEnabled) {
    if (onSetupRoute && !hasInstallJustCompleted()) {
      return <Navigate to="/login" replace />;
    }
    if (!onSetupRoute) {
      return children ? <>{children}</> : <Outlet />;
    }
  }

  if (mode === 'install-session-offline') {
    if (!onSetupRoute) {
      return <Navigate to="/setup" replace />;
    }
    return children ? <>{children}</> : <Outlet />;
  }

  if (mode === 'setup') {
    if (!onSetupRoute) {
      return <Navigate to="/setup" replace />;
    }
    return children ? <>{children}</> : <Outlet />;
  }

  return children ? <>{children}</> : <Outlet />;
}
