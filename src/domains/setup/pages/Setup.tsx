import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
} from '../../../shared/components/settings/SettingsModalFrame';
import {
  authorizeSetupToken,
  clearInstallJustCompleted,
  clearSetupSession,
  createSetupAdmin,
  fetchSetupStatus,
  hasInstallJustCompleted,
  hasSetupSession,
  markInstallJustCompleted,
  saveDatabaseConnection,
  SetupNetworkError,
  testDatabaseConnection,
  type SetupOperation,
  type SetupStatus,
} from '../api/setup.api';
import type { InstallWizardStage } from '../content/install-wizard-copy';
import { isValidSetupEmail } from '../lib/setup-email';
import InstallWizardShell from '../components/InstallWizardShell';
import ServerUnavailableScreen from '../components/ServerUnavailableScreen';
import DatabaseUnavailableScreen from '../components/DatabaseUnavailableScreen';
import InstallWelcomeStep from '../components/steps/InstallWelcomeStep';
import InstallCredentialsStep from '../components/steps/InstallCredentialsStep';
import InstallProgressStep from '../components/steps/InstallProgressStep';
import InstallCompleteStep from '../components/steps/InstallCompleteStep';
import { INSTALL_COPY } from '../content/install-wizard-copy';

export default function Setup() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<InstallWizardStage>('welcome');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [coreUnreachable, setCoreUnreachable] = useState(false);
  const [databaseUnavailable, setDatabaseUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);

  const [token, setToken] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const defaultDbHost =
    (window as any)._env_?.REACT_APP_ENVIRONMENT === 'self-hosted'
      ? 'nogira-deploy-postgres'
      : 'nogira-postgres';
  const [host, setHost] = useState(defaultDbHost);
  const [port, setPort] = useState('5432');
  const [database, setDatabase] = useState('db_nogira');
  const [dbUser, setDbUser] = useState('u_nogira');
  const [dbPassword, setDbPassword] = useState('nogira_pass');

  const applyStatus = useCallback((s: SetupStatus) => {
    setStatus(s);
    setCoreUnreachable(false);

    if (s.loginEnabled || s.state === 'INITIALIZED') {
      setDatabaseUnavailable(false);
      if (hasInstallJustCompleted() || hasSetupSession()) {
        markInstallJustCompleted();
        setStage('complete');
        return;
      }
      clearSetupSession();
      navigate('/login', { replace: true });
      return;
    }

    if (
      s.instanceInitialized === true &&
      (s.state === 'DB_INVALID' || s.state === 'DB_REQUIRED' || s.state === 'RECOVERY_MODE')
    ) {
      setDatabaseUnavailable(true);
      return;
    }
    setDatabaseUnavailable(false);

    if (s.state === 'BOOTSTRAPPING' || s.setupInProgress) {
      if (hasSetupSession()) {
        setStage('progress');
      }
      return;
    }
    if (s.state === 'DB_REQUIRED' || s.state === 'DB_INVALID') {
      if (hasSetupSession()) {
        setStage('database');
      } else {
        setStage('welcome');
      }
      return;
    }
    if (s.state === 'RECOVERY_MODE') {
      setError(s.message || 'Installation recovery required');
      if (hasSetupSession()) setStage('progress');
      return;
    }
    if (s.state === 'ADMIN_REQUIRED') {
      setStage(hasSetupSession() ? 'credentials' : 'welcome');
    }
  }, [navigate]);

  const refreshStatus = useCallback(async () => {
    try {
      const s = await fetchSetupStatus();
      applyStatus(s);
      return s;
    } catch (e) {
      if (e instanceof SetupNetworkError) {
        setCoreUnreachable(true);
        if (hasSetupSession() || hasInstallJustCompleted()) {
          setStage((prev) => (prev === 'complete' ? 'complete' : 'progress'));
        }
        throw e;
      }
      setError(e instanceof Error ? e.message : 'Failed to load setup');
      throw e;
    }
  }, [applyStatus]);

  useEffect(() => {
    refreshStatus()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [refreshStatus]);

  useEffect(() => {
    if (stage !== 'progress') return;
    const id = window.setInterval(() => {
      refreshStatus()
        .then((s) => {
          if (s.loginEnabled || s.state === 'INITIALIZED') {
            markInstallJustCompleted();
            setStage('complete');
          }
        })
        .catch(() => undefined);
    }, 1500);
    return () => window.clearInterval(id);
  }, [stage, refreshStatus]);

  const operations: SetupOperation[] = useMemo(() => status?.operations || [], [status]);

  const onAuthorize = async () => {
    setError('');
    setBusy(true);
    try {
      const result = await authorizeSetupToken(token);
      applyStatus(result.status);
      if (result.status.state === 'DB_REQUIRED' || result.status.state === 'DB_INVALID') {
        setStage('database');
      } else if (result.status.state === 'BOOTSTRAPPING' || result.status.setupInProgress) {
        setStage('progress');
      } else {
        setStage('credentials');
      }
    } catch (e: any) {
      setError(e?.message || 'Authorization failed');
    } finally {
      setBusy(false);
    }
  };

  const onInstall = async () => {
    setError('');
    if (!isValidSetupEmail(email)) {
      setError('Enter a valid email address (for example name@company.com)');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setBusy(true);
    setStage('progress');
    try {
      const s = await createSetupAdmin({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
      applyStatus(s);
      setStage('progress');
    } catch (e: any) {
      if (e instanceof SetupNetworkError) {
        setCoreUnreachable(true);
      } else {
        setError(e?.message || 'Failed to start installation');
        setStage('credentials');
      }
    } finally {
      setBusy(false);
    }
  };

  const onSaveDb = async () => {
    setError('');
    setBusy(true);
    try {
      await testDatabaseConnection({
        host: host.trim(),
        port: Number(port) || 5432,
        database: database.trim(),
        username: dbUser.trim(),
        password: dbPassword,
      });
      const s = await saveDatabaseConnection({
        host: host.trim(),
        port: Number(port) || 5432,
        database: database.trim(),
        username: dbUser.trim(),
        password: dbPassword,
      });
      applyStatus(s);
      if (s.state === 'ADMIN_REQUIRED') setStage('credentials');
      else if (s.state === 'BOOTSTRAPPING') setStage('progress');
    } catch (e: any) {
      setError(e?.message || 'Failed to configure database');
    } finally {
      setBusy(false);
    }
  };

  const onLoginClick = () => {
    clearInstallJustCompleted();
    clearSetupSession();
    navigate('/login', { replace: true });
  };

  if (loading) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: '#667085' }}>
        Loading setup…
      </div>
    );
  }

  const retryStatus = () => {
    setLoading(true);
    setDatabaseUnavailable(false);
    refreshStatus()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  if (databaseUnavailable) {
    return (
      <DatabaseUnavailableScreen
        onRetry={retryStatus}
        errorCode={status?.errorCode || INSTALL_COPY.defaultErrorCode}
        message={status?.message}
      />
    );
  }

  if (coreUnreachable && !hasSetupSession() && !hasInstallJustCompleted()) {
    return (
      <ServerUnavailableScreen onRetry={retryStatus} errorCode={INSTALL_COPY.defaultErrorCode} />
    );
  }

  const footer =
    stage === 'welcome' ? (
      <>
        <div />
        <ActionButton text={busy ? 'Validating…' : 'Continue'} color="black" size="md" enabled={!busy && token.trim().length > 0} onClick={onAuthorize} />
      </>
    ) : stage === 'database' ? (
      <>
        <ActionButton text="Back" color="gray" size="md" onClick={() => setStage('welcome')} />
        <ActionButton text={busy ? 'Saving…' : 'Continue'} color="black" size="md" enabled={!busy} onClick={onSaveDb} />
      </>
    ) : stage === 'credentials' ? (
      <>
        <ActionButton text="Back" color="gray" size="md" onClick={() => setStage('welcome')} />
        <ActionButton
          text={busy ? 'Starting…' : 'Install NoGira'}
          color="black"
          size="md"
          enabled={!busy && Boolean(fullName && email && password && confirmPassword)}
          onClick={onInstall}
        />
      </>
    ) : stage === 'progress' ? (
      <>
        <div style={{ fontSize: 13, color: '#6B7280' }}>
          {coreUnreachable ? 'Connection lost' : 'Installation in progress'}
        </div>
        {coreUnreachable ? (
          <ActionButton
            text="Retry"
            color="black"
            size="md"
            onClick={() => {
              setError('');
              refreshStatus().catch(() => undefined);
            }}
          />
        ) : (
          <div />
        )}
      </>
    ) : (
      <>
        <div />
        <ActionButton text="Log in to NoGira" color="black" size="md" trailingIcon={Zap} onClick={onLoginClick} />
      </>
    );

  return (
    <div className="ng-install-page">
      <InstallWizardShell stage={stage} error={error} footer={footer}>
        {stage === 'welcome' ? <InstallWelcomeStep token={token} onTokenChange={setToken} /> : null}
        {stage === 'credentials' ? (
          <InstallCredentialsStep
            fullName={fullName}
            email={email}
            password={password}
            confirmPassword={confirmPassword}
            onChange={(field, value) => {
              if (field === 'fullName') setFullName(value);
              if (field === 'email') setEmail(value);
              if (field === 'password') setPassword(value);
              if (field === 'confirmPassword') setConfirmPassword(value);
            }}
          />
        ) : null}
        {stage === 'progress' ? (
          <InstallProgressStep operations={operations} connectionLost={coreUnreachable} />
        ) : null}
        {stage === 'complete' ? <InstallCompleteStep /> : null}
        {stage === 'database' ? (
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#16A34A', marginBottom: 6 }}>Database</div>
            <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 700 }}>Connect database</h2>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: '#6B7280' }}>
              PostgreSQL connection details for this NoGira instance.
            </p>
            <label style={settingsModalLabelStyle}>Host</label>
            <input value={host} onChange={(e) => setHost(e.target.value)} style={{ ...settingsModalInputStyle, marginBottom: 10 }} />
            <label style={settingsModalLabelStyle}>Port</label>
            <input value={port} onChange={(e) => setPort(e.target.value)} style={{ ...settingsModalInputStyle, marginBottom: 10 }} />
            <label style={settingsModalLabelStyle}>Database</label>
            <input value={database} onChange={(e) => setDatabase(e.target.value)} style={{ ...settingsModalInputStyle, marginBottom: 10 }} />
            <label style={settingsModalLabelStyle}>Username</label>
            <input value={dbUser} onChange={(e) => setDbUser(e.target.value)} style={{ ...settingsModalInputStyle, marginBottom: 10 }} />
            <label style={settingsModalLabelStyle}>Password</label>
            <input type="password" value={dbPassword} onChange={(e) => setDbPassword(e.target.value)} style={settingsModalInputStyle} />
          </div>
        ) : null}
      </InstallWizardShell>
    </div>
  );
}
