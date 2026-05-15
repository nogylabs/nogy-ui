import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthPageLayout from '../../identity/components/auth/AuthPageLayout';
import {
  authButton,
  authButtonDisabled,
  authInput,
} from '../../identity/components/auth/AuthStyles';
import { Eye, EyeOff } from 'lucide-react';
import {
  createSetupAdmin,
  fetchSetupStatus,
  saveDatabaseConnection,
  testDatabaseConnection,
  type SetupStatus,
} from '../api/setup.api';

const passwordWrapper: React.CSSProperties = { position: 'relative', width: '100%' };
const passwordInp: React.CSSProperties = { ...authInput, paddingRight: 40 };
const eyeButton: React.CSSProperties = {
  position: 'absolute',
  right: 8,
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
};

type Step = 'loading' | 'database' | 'admin' | 'building' | 'done';

export default function Setup() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('loading');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [testingDb, setTestingDb] = useState(false);
  const [savingDb, setSavingDb] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const defaultDbHost =
    (window as any)._env_?.REACT_APP_ENVIRONMENT === 'self-hosted'
      ? 'nogira-deploy-postgres'
      : 'nogira-postgres';
  const [host, setHost] = useState(defaultDbHost);
  const [port, setPort] = useState('5432');
  const [database, setDatabase] = useState('db_nogira');
  const [dbUser, setDbUser] = useState('u_nogira');
  const [dbPassword, setDbPassword] = useState('nogira_pass');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const refreshStatus = useCallback(async () => {
    const s = await fetchSetupStatus();
    setStatus(s);
    if (s.loginEnabled || s.state === 'INITIALIZED') {
      setStep('done');
      return s;
    }
    if (s.state === 'BOOTSTRAPPING') {
      setStep('building');
      return s;
    }
    if (s.databaseConfigured && (s.state === 'ADMIN_REQUIRED' || !s.setupCompleted)) {
      setStep('admin');
      return s;
    }
    setStep('database');
    return s;
  }, []);

  useEffect(() => {
    refreshStatus().catch((e) => {
      setError(e?.message || 'Failed to load setup');
      setStep('database');
    });
  }, [refreshStatus]);

  useEffect(() => {
    if (step !== 'building') return;
    const id = window.setInterval(() => {
      refreshStatus().then((s) => {
        if (s.loginEnabled) {
          setStep('done');
          navigate('/login', { replace: true });
        }
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [step, refreshStatus, navigate]);

  useEffect(() => {
    if (step === 'done') {
      navigate('/login', { replace: true });
    }
  }, [step, navigate]);

  const dbPayload = () => ({
    host: host.trim(),
    port: Number(port) || 5432,
    database: database.trim(),
    username: dbUser.trim(),
    password: dbPassword,
  });

  const onTestDb = async () => {
    setError('');
    setTestingDb(true);
    try {
      await testDatabaseConnection(dbPayload());
    } catch (e: any) {
      setError(e?.message || 'Connection failed');
    } finally {
      setTestingDb(false);
    }
  };

  const onSaveDb = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavingDb(true);
    try {
      await saveDatabaseConnection(dbPayload());
      setStep('building');
      const s = await refreshStatus();
      if (s.state === 'ADMIN_REQUIRED') {
        setStep('admin');
      } else if (s.state === 'RECOVERY_MODE' || s.state === 'DB_INVALID') {
        setError(s.message || 'Database setup failed');
        setStep('database');
      } else if (s.state !== 'BOOTSTRAPPING') {
        setStep('database');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to configure database');
    } finally {
      setSavingDb(false);
    }
  };

  const onCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreatingAdmin(true);
    setStep('building');
    try {
      await createSetupAdmin({ fullName: fullName.trim(), email: email.trim(), password });
      await refreshStatus();
      navigate('/login', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Failed to create administrator');
      setStep('admin');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const phaseLabel =
    status?.bootstrapPhase && status?.phaseLabels
      ? status.phaseLabels[status.bootstrapPhase]
      : 'Building system';

  const secondaryButton: React.CSSProperties = {
    ...authButton,
    background: '#fff',
    color: '#111827',
  };

  if (step === 'loading') {
    return (
      <AuthPageLayout title="NoGira Setup" description="Loading setup status…">
        <p style={{ color: '#667085', fontSize: 14, margin: 0 }}>Please wait…</p>
      </AuthPageLayout>
    );
  }

  if (step === 'building') {
    return (
      <AuthPageLayout
        title="Setting up NoGira"
        description="Please keep this window open until setup completes."
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{phaseLabel}</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#667085', lineHeight: 1.6 }}>
            <li>Building system</li>
            <li>Creating default values</li>
            <li>Creating templates</li>
            <li>Creating schemes</li>
            <li>Creating onboarding tasks</li>
          </ul>
        </div>
      </AuthPageLayout>
    );
  }

  if (step === 'admin') {
    return (
      <AuthPageLayout
        title="Create administrator"
        description="Create the first system administrator account for this instance."
        error={error}
        as="form"
        onSubmit={onCreateAdmin}
      >
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name *"
          type="text"
          style={authInput}
          required
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email *"
          type="email"
          style={authInput}
          required
        />
        <div style={passwordWrapper}>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password * (min 8 characters)"
            type={showPassword ? 'text' : 'password'}
            style={passwordInp}
            required
            minLength={8}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={eyeButton}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button
          type="submit"
          style={creatingAdmin ? authButtonDisabled : authButton}
          disabled={creatingAdmin}
        >
          {creatingAdmin ? 'Creating account…' : 'Create administrator & finish setup'}
        </button>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout
      title="Connect database"
      description="Enter your PostgreSQL connection details. You can test the connection before continuing."
      error={error}
      as="form"
      onSubmit={onSaveDb}
    >
      <input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Host *" style={authInput} required />
      <input value={port} onChange={(e) => setPort(e.target.value)} placeholder="Port *" type="number" style={authInput} required />
      <input value={database} onChange={(e) => setDatabase(e.target.value)} placeholder="Database name *" style={authInput} required />
      <input value={dbUser} onChange={(e) => setDbUser(e.target.value)} placeholder="Username *" style={authInput} required />
      <input
        value={dbPassword}
        onChange={(e) => setDbPassword(e.target.value)}
        placeholder="Password *"
        type="password"
        style={authInput}
        required
      />
      <button
        type="button"
        onClick={onTestDb}
        style={testingDb ? authButtonDisabled : secondaryButton}
        disabled={testingDb}
      >
        {testingDb ? 'Testing…' : 'Test connection'}
      </button>
      <button type="submit" style={savingDb ? authButtonDisabled : authButton} disabled={savingDb}>
        {savingDb ? 'Saving…' : 'Continue'}
      </button>
    </AuthPageLayout>
  );
}
