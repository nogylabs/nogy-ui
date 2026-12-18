import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, MessageSquareText, UserRound } from 'lucide-react';
import AuthPageLayout, { AuthField } from '../components/auth/AuthPageLayout';
import {
  authFieldInput,
  authButton,
  authButtonDisabled,
  authLink,
  authSuccessText,
} from '../components/auth/AuthStyles';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

function apiBase(): string {
  return getRuntimeApiBase();
}

export default function AccessRequest() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/system/settings/registration`, { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (data?.userSelfRegistrationEnabled && !cancelled) {
            navigate('/register', { replace: true });
            return;
          }
        }
      } catch {
        /* show access request form */
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch(`${apiBase()}/api/access-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), fullName: fullName.trim() || null, reason: reason.trim() }),
      });

      const data = await res.json();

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

  if (checking) {
    return (
      <AuthPageLayout eyebrow="Join your team" title={(app) => `Request access to ${app}`}>
        <p style={{ color: '#667085', fontSize: 14, textAlign: 'center' }}>Loading…</p>
      </AuthPageLayout>
    );
  }

  if (success) {
    return (
      <AuthPageLayout
        eyebrow="Request sent"
        title="Request submitted"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <p style={authSuccessText}>
              Your access request has been submitted. We will notify you by email once it has been processed.
            </p>
            <Link to="/login" style={authLink}>
              Return to login
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <AuthPageLayout
      eyebrow="Join your team"
      title={(app) => `Request access to ${app}`}
      description="An administrator must approve your request before you can sign in."
      error={error}
      as="form"
      onSubmit={onSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Have an account?{' '}
          <Link to="/login" style={authLink}>
            Login
          </Link>
          {' · '}
          <Link to="/register" style={authLink}>
            Register
          </Link>
        </div>
      }
    >
      <AuthField label="Full name (optional)" icon={UserRound}>
        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full name (optional)"
          type="text"
          style={authFieldInput}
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
      <AuthField label="Reason for access" icon={MessageSquareText} required multiline>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for access *"
          style={{ ...authFieldInput, minHeight: 100, resize: 'vertical' }}
          required
          minLength={10}
        />
      </AuthField>

      <button type="submit" style={loading ? authButtonDisabled : authButton} disabled={loading}>
        {loading ? 'Submitting…' : 'Submit request'}
      </button>
    </AuthPageLayout>
  );
}
