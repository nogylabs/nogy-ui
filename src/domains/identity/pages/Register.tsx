import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle2, XCircle } from 'lucide-react';
import AuthPageLayout from '../components/auth/AuthPageLayout';
import { authInput, authButton, authButtonDisabled } from '../components/auth/AuthStyles';
import PasswordValidator from '../components/auth/PasswordValidator';

function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

type RegistrationMode = 'loading' | 'signup' | 'access-request';

function isPasswordValid(pwd: string): boolean {
  return (
    pwd.length >= 8 &&
    /[a-z]/.test(pwd) &&
    /[A-Z]/.test(pwd) &&
    /[0-9]/.test(pwd) &&
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(pwd)
  );
}

export default function Register() {
  const [mode, setMode] = useState<RegistrationMode>('loading');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/system/settings/registration`, { credentials: 'include' });
        if (!res.ok) {
          if (!cancelled) setMode('access-request');
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setMode(data?.selfRegistrationEnabled ? 'signup' : 'access-request');
        }
      } catch {
        if (!cancelled) setMode('access-request');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const passwordsMatch = Boolean(password && confirmPassword && password === confirmPassword);
  const passwordMismatch = Boolean(confirmPassword && password && password !== confirmPassword);

  const signupValid =
    fullName.trim().length > 0 && email.trim().length > 0 && isPasswordValid(password) && passwordsMatch;

  const accessRequestValid =
    fullName.trim().length > 0 && email.trim().length > 0 && reason.trim().length >= 10;

  const onSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!signupValid) return;

    setLoading(true);
    try {
      const res = await fetch(`${apiBase()}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          password,
          confirmPassword,
          fullName: fullName.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Registration failed');
        return;
      }
      setSuccess(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onAccessRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!accessRequestValid) {
      if (!reason.trim() || reason.trim().length < 10) {
        setError('Please describe why you need access (at least 10 characters).');
      }
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase()}/api/access-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim(),
          reason: reason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || 'Failed to submit access request');
        return;
      }
      setSuccess(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (mode === 'loading') {
    return (
      <AuthPageLayout title="Register">
        <p style={{ color: '#667085', fontSize: 14, textAlign: 'center' }}>Loading…</p>
      </AuthPageLayout>
    );
  }

  if (success && mode === 'signup') {
    return (
      <AuthPageLayout
        title="Registration successful"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
            <p style={{ color: '#667085', marginBottom: 24, fontSize: 14 }}>
              Thanks for registering. Check your inbox for a confirmation link to activate your account.
            </p>
            <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
              Return to login
            </Link>
          </div>
        }
      />
    );
  }

  if (success && mode === 'access-request') {
    return (
      <AuthPageLayout
        title="Request submitted"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
            <p style={{ color: '#667085', marginBottom: 24, fontSize: 14 }}>
              Thanks — we received your access request. An administrator will review it. You will get an email when it
              is approved or rejected.
            </p>
            <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
              Return to login
            </Link>
          </div>
        }
      />
    );
  }

  if (mode === 'signup') {
    return (
      <AuthPageLayout
        title="Register"
        description="Create your account with email and password."
        error={error}
        as="form"
        onSubmit={onSignupSubmit}
        footerLinks={
          <div style={{ textAlign: 'center' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
              Login
            </Link>
          </div>
        }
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
        <div style={passwordWrapperStyle}>
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password *"
            type={showPassword ? 'text' : 'password'}
            style={passwordInputStyle}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={eyeButtonStyle}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <PasswordValidator password={password} />
        <div>
          <div style={passwordWrapperStyle}>
            <input
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password *"
              type={showConfirmPassword ? 'text' : 'password'}
              style={{
                ...passwordInputStyle,
                borderColor: passwordMismatch ? '#EF4444' : passwordsMatch ? '#10B981' : undefined,
              }}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              style={eyeButtonStyle}
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {confirmPassword ? (
            <div style={matchIndicatorContainerStyle}>
              {passwordsMatch ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={16} style={{ color: '#10B981' }} />
                  <span style={{ color: '#10B981', fontSize: 12 }}>Passwords match</span>
                </div>
              ) : passwordMismatch ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <XCircle size={16} style={{ color: '#EF4444' }} />
                  <span style={{ color: '#EF4444', fontSize: 12 }}>Passwords do not match</span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <button
          type="submit"
          style={!signupValid || loading ? authButtonDisabled : authButton}
          disabled={!signupValid || loading}
        >
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout
      title="Register"
      description="Submit a request for access. No account is created until an administrator approves your request."
      error={error}
      as="form"
      onSubmit={onAccessRequestSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
            Login
          </Link>
          {' · '}
          <Link to="/access-request" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
            Request access (alternate link)
          </Link>
        </div>
      }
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
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Why do you need access? (at least 10 characters) *"
        style={{ ...authInput, minHeight: 100, resize: 'vertical' }}
        required
        minLength={10}
      />
      <button
        type="submit"
        style={!accessRequestValid || loading ? authButtonDisabled : authButton}
        disabled={!accessRequestValid || loading}
      >
        {loading ? 'Submitting…' : 'Submit access request'}
      </button>
    </AuthPageLayout>
  );
}

const passwordWrapperStyle: React.CSSProperties = { position: 'relative', width: '100%' };
const passwordInputStyle: React.CSSProperties = { ...authInput, paddingRight: 40, width: '100%' };
const eyeButtonStyle: React.CSSProperties = {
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
  color: '#667085',
  zIndex: 1,
};
const matchIndicatorContainerStyle: React.CSSProperties = { marginTop: 4, marginBottom: 8 };
