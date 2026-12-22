import { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import AuthPageLayout, { AuthField } from '../components/auth/AuthPageLayout';
import { authFieldInput, authButton, authLink, authMutedLink } from '../components/auth/AuthStyles';
import { authenticatedHomePath } from '../../../shared/lib/viewportBreakpoints';
import { initPreferencesSync } from '../../../shared/lib/preferencesSync';

const passwordWrapper: React.CSSProperties = {
  position: 'relative',
  width: '100%',
};

const passwordInp: React.CSSProperties = {
  ...authFieldInput,
  paddingRight: 44, // Make room for eye icon
};

const eyeButton: React.CSSProperties = {
  position: 'absolute',
  right: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'var(--ng-fg-muted, #667085)',
  zIndex: 1,
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const gameToken = searchParams.get('game')?.trim().toUpperCase() || null;
  const registerHref = gameToken ? `/register?game=${encodeURIComponent(gameToken)}` : '/register';
  const [help, setHelp] = useState<{ documentationEnabled: boolean; supportEnabled: boolean } | null>(null);
  useEffect(() => {
    void fetch('/help/api/help-centre', { credentials: 'same-origin' })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => { if (payload?.enabled) setHelp({ documentationEnabled: payload.documentationEnabled, supportEnabled: payload.supportEnabled }); })
      .catch(() => undefined);
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const res = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (res.status === 503 && data?.setupState) {
        setError(data?.message || 'Setup is not complete.');
        navigate('/setup', { replace: true });
        return;
      }
      if (res.status === 403 && data?.customer) {
        location.replace(typeof data.redirect === 'string' ? data.redirect : '/help/support/sign-in');
        return;
      }
      setError(data?.message || 'Login failed');
      return;
    }
    
    // Store token in localStorage
    const data = await res.json();
    if (data.token) {
      localStorage.setItem('token', data.token);
      // NG-766-P1: re-hydrate prefs now that a session exists (login page skipped server sync).
      void initPreferencesSync();
    }
    
    if (gameToken) {
      navigate(`/challenges/join/${gameToken}`, { replace: true });
      return;
    }
    navigate(authenticatedHomePath(), { replace: true });
  };

  return (
    <AuthPageLayout
      eyebrow="Welcome back"
      title={(app) => `Sign in to ${app}`}
      description="Enter your email and password to continue to your workspaces."
      error={error}
      as="form"
      onSubmit={onSubmit}
      footerLinks={
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
        }}>
          <Link to="/forgot-password" style={authMutedLink}>
            Forgot Password?
          </Link>
          <span>
            No account? <Link to={registerHref} style={authLink}>Register</Link>
          </span>
        </div>
      }
    >
      <AuthField label="Email" icon={Mail}>
        <input
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Email"
          type="email"
          style={authFieldInput}
        />
      </AuthField>

      <AuthField label="Password" icon={LockKeyhole}>
        <div style={passwordWrapper}>
          <input
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            type={showPassword ? 'text' : 'password'}
            style={passwordInp}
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
      </AuthField>

      <button type="submit" style={authButton}>Login</button>
      {help && (help.documentationEnabled || help.supportEnabled) && (
        <p style={{ display: 'flex', gap: 16, justifyContent: 'center', marginTop: 16 }}>
          {help.documentationEnabled && <a href="/help/docs" style={authLink}>Documentation</a>}
          {help.supportEnabled && <a href="/help/support" style={authLink}>Get support</a>}
        </p>
      )}
    </AuthPageLayout>
  );
}


