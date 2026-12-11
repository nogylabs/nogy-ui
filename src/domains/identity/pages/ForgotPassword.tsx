import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import AuthPageLayout, { AuthField } from '../components/auth/AuthPageLayout';
import { authFieldInput, authButton, authLink, authSuccessText } from '../components/auth/AuthStyles';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    try {
      const base = getRuntimeApiBase();
      const res = await fetch(`${base}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.message || 'Failed to send reset email');
        return;
      }

      setSuccess(true);
    } catch (err) {
      setError('Failed to send reset email. Please try again later.');
    }
  };

  if (success) {
    return (
      <AuthPageLayout
        eyebrow="Check your inbox"
        title="Check your email"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <p style={authSuccessText}>
              We've sent password reset instructions to {email}. Please check your inbox and follow the link to reset your password.
            </p>
            <Link to="/login" style={authLink}>Return to Login</Link>
          </div>
        }
      />
    );
  }

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Reset your password"
      description="Enter your email and we'll send you instructions to reset your password."
      error={error}
      as="form"
      onSubmit={onSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Remember your password? <Link to="/login" style={authLink}>Login</Link>
        </div>
      }
    >
      <AuthField label="Email" icon={Mail} required>
        <input
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Email *"
          type="email"
          style={authFieldInput}
          required
        />
      </AuthField>

      <button type="submit" style={authButton}>
        Send Reset Instructions
      </button>
    </AuthPageLayout>
  );
}

