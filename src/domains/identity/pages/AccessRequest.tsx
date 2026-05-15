import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthPageLayout from '../components/auth/AuthPageLayout';
import { authInput, authButton, authButtonDisabled } from '../components/auth/AuthStyles';

function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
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
          if (data?.selfRegistrationEnabled && !cancelled) {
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
      <AuthPageLayout title="Request access">
        <p style={{ color: '#667085', fontSize: 14, textAlign: 'center' }}>Loading…</p>
      </AuthPageLayout>
    );
  }

  if (success) {
    return (
      <AuthPageLayout
        title="Request submitted"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
            <p style={{ color: '#667085', marginBottom: 24, fontSize: 14 }}>
              Your access request has been submitted. We will notify you by email once it has been processed.
            </p>
            <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
              Return to login
            </Link>
          </div>
        }
      />
    );
  }

  return (
    <AuthPageLayout
      title="Request access"
      description="Submit a request for access. An administrator must approve before you can sign in."
      error={error}
      as="form"
      onSubmit={onSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Have an account?{' '}
          <Link to="/login" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
            Login
          </Link>
          {' · '}
          <Link to="/register" style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}>
            Register
          </Link>
        </div>
      }
    >
      <input
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        placeholder="Full name (optional)"
        type="text"
        style={authInput}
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
        placeholder="Reason for access *"
        style={{ ...authInput, minHeight: 100, resize: 'vertical' }}
        required
        minLength={10}
      />

      <button type="submit" style={loading ? authButtonDisabled : authButton} disabled={loading}>
        {loading ? 'Submitting…' : 'Submit request'}
      </button>
    </AuthPageLayout>
  );
}
