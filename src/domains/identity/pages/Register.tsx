import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle2, XCircle, LockKeyhole, Mail, MessageSquareText, UserRound } from 'lucide-react';
import AuthPageLayout, { AuthField } from '../components/auth/AuthPageLayout';
import {
  authFieldInput,
  authButton,
  authButtonDisabled,
  authLink,
  authSuccessText,
} from '../components/auth/AuthStyles';
import PasswordValidator from '../components/auth/PasswordValidator';
import { showToast } from '../../../shared/components/toast';
import {
  challengeEnrollLandingPath,
  joinChallengeByGameToken,
  loginAndJoinChallenge,
  normalizeGameToken,
} from '../../challenge/lib/challenge-game-auth';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

function apiBase(): string {
  return getRuntimeApiBase();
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const gameToken = normalizeGameToken(searchParams.get('game'));
  const [mode, setMode] = useState<RegistrationMode>('loading');
  const [gameJoining, setGameJoining] = useState(Boolean(gameToken));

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
          setMode(data?.userSelfRegistrationEnabled ? 'signup' : 'access-request');
        }
      } catch {
        if (!cancelled) setMode('access-request');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!gameToken) {
      setGameJoining(false);
      return;
    }
    const existing = localStorage.getItem('token');
    if (!existing) {
      setGameJoining(false);
      return;
    }
    let cancelled = false;
    setGameJoining(true);
    joinChallengeByGameToken(gameToken).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        showToast({ variant: 'green', message: 'You joined the event challenge' });
        navigate(challengeEnrollLandingPath(), { replace: true });
        return;
      }
      setGameJoining(false);
      setError(result.error);
    });
    return () => {
      cancelled = true;
    };
  }, [gameToken, navigate]);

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

      if (gameToken) {
        const joinResult = await loginAndJoinChallenge(email.trim(), password, gameToken);
        if (joinResult.ok) {
          showToast({ variant: 'green', message: 'You joined the event challenge — waiting for start' });
          navigate(challengeEnrollLandingPath(), { replace: true });
          return;
        }
        if (joinResult.loginFailed) {
          setError(joinResult.error);
          return;
        }
        setError(
          `${joinResult.error}. Your account was created — please sign in to join the challenge.`,
        );
        setSuccess(true);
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

  const loginHref = gameToken ? `/login?game=${encodeURIComponent(gameToken)}` : '/login';

  if (mode === 'loading' || gameJoining) {
    return (
      <AuthPageLayout eyebrow="Get started" title={(app) => `Create your ${app} account`}>
        <p style={{ color: '#667085', fontSize: 14, textAlign: 'center' }}>
          {gameJoining ? 'Joining challenge…' : 'Loading…'}
        </p>
      </AuthPageLayout>
    );
  }

  if (success && mode === 'signup') {
    return (
      <AuthPageLayout
        eyebrow="All set"
        title="Registration successful"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <p style={authSuccessText}>
              Thanks for registering. Check your inbox for a confirmation link to activate your account.
            </p>
            <Link to={loginHref} style={authLink}>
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
        eyebrow="Request sent"
        title="Request submitted"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <p style={authSuccessText}>
              Thanks — we received your access request. An administrator will review it. You will get an email when it
              is approved or rejected.
            </p>
            <Link to={loginHref} style={authLink}>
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
        eyebrow="Get started"
        title={(app) => `Create your ${app} account`}
        description={
          gameToken
            ? 'Create your account to join the event challenge.'
            : 'Set up your account to start working with your team.'
        }
        error={error}
        as="form"
        onSubmit={onSignupSubmit}
        footerLinks={
          <div style={{ textAlign: 'center' }}>
            Already have an account?{' '}
            <Link to={loginHref} style={authLink}>
              Login
            </Link>
          </div>
        }
      >
        {gameToken ? (
          <div
            style={{
              marginBottom: 12,
              padding: '10px 12px',
              borderRadius: 8,
              background: '#F0FDF4',
              border: '1px solid #ABEFC6',
              fontSize: 13,
              color: '#067647',
            }}
          >
            Challenge code: <strong style={{ fontFamily: 'ui-monospace, monospace' }}>{gameToken}</strong>
          </div>
        ) : null}
        <AuthField label="Full name" icon={UserRound} required>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name *"
            type="text"
            style={authFieldInput}
            required
          />
        </AuthField>
        <AuthField label="Email" icon={Mail} required>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email *"
            type="email"
            style={authFieldInput}
            required
          />
        </AuthField>
        <AuthField label="Password" icon={LockKeyhole} required>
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
        </AuthField>
        <PasswordValidator password={password} />
        <div>
          <AuthField label="Confirm password" icon={LockKeyhole} required>
            <div style={passwordWrapperStyle}>
              <input
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password *"
                type={showConfirmPassword ? 'text' : 'password'}
                style={{
                  ...passwordInputStyle,
                  borderColor: passwordMismatch ? '#EF4444' : passwordsMatch ? '#10B981' : passwordInputStyle.borderColor,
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
          </AuthField>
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
          {loading ? (gameToken ? 'Creating account & joining…' : 'Creating account…') : gameToken ? 'Create account & join' : 'Create account'}
        </button>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout
      eyebrow="Get started"
      title="Request an account"
      description="No account is created until an administrator approves your request."
      error={error}
      as="form"
      onSubmit={onAccessRequestSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link to={loginHref} style={authLink}>
            Login
          </Link>
          {' · '}
          <Link to="/access-request" style={authLink}>
            Request access (alternate link)
          </Link>
        </div>
      }
    >
      <AuthField label="Full name" icon={UserRound} required>
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name *"
          type="text"
          style={authFieldInput}
          required
        />
      </AuthField>
      <AuthField label="Email" icon={Mail} required>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email *"
          type="email"
          style={authFieldInput}
          required
        />
      </AuthField>
      <AuthField label="Why do you need access? (at least 10 characters)" icon={MessageSquareText} required multiline>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Why do you need access? (at least 10 characters) *"
          style={{ ...authFieldInput, minHeight: 100, resize: 'vertical' }}
          required
          minLength={10}
        />
      </AuthField>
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
const passwordInputStyle: React.CSSProperties = { ...authFieldInput, paddingRight: 44, width: '100%' };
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
