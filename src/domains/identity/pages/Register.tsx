import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthPageLayout from '../components/auth/AuthPageLayout';
import { authInput, authButton, authButtonDisabled } from '../components/auth/AuthStyles';

/**
 * Public `/register` — submits an **access request** (no `User` row until admin approves).
 * Admins review at `/settings/access-requests` (**SYSTEM_ADMIN**).
 */
export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const isFormValid =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    reason.trim().length >= 10;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Full name is required');
      return;
    }
    if (!reason.trim() || reason.trim().length < 10) {
      setError('Please describe why you need access (at least 10 characters).');
      return;
    }

    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
      const res = await fetch(`${base}/api/access-requests`, {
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
        setLoading(false);
        return;
      }
      setSuccess(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthPageLayout
        title="Request submitted"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✓</div>
            <p style={{ color: '#667085', marginBottom: 24, fontSize: 14 }}>
              Thanks — we received your access request. An administrator will review it at{' '}
              <strong>/settings/access-requests</strong>. You will get an email when it is approved or rejected. If
              approved, you will receive a separate message to activate your account.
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
      title="Register"
      description="Submit a request for access. No account is created until an administrator approves your request."
      error={error}
      as="form"
      onSubmit={onSubmit}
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

      <button type="submit" style={!isFormValid || loading ? authButtonDisabled : authButton} disabled={!isFormValid || loading}>
        {loading ? 'Submitting…' : 'Submit access request'}
      </button>
    </AuthPageLayout>
  );
}
