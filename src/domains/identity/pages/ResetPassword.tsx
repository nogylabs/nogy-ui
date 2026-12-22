import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, CheckCircle2, XCircle, LockKeyhole } from 'lucide-react';
import AuthPageLayout, { AuthField } from '../components/auth/AuthPageLayout';
import {
  authFieldInput,
  authButton,
  authButtonDisabled,
  authLink,
  authSuccessText,
} from '../components/auth/AuthStyles';
import PasswordValidator from '../components/auth/PasswordValidator';
import { isPasswordValid } from '../lib/passwordRules';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

export default function ResetPassword() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [customer,setCustomer]=useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    // Validate token on mount
    const validateToken = async () => {
      if (!token) {
        setError('Invalid reset link');
        setLoading(false);
        return;
      }

      try {
        const base = getRuntimeApiBase();
        const res = await fetch(`${base}/api/auth/validate-reset-token/${token}`, {
          credentials: 'include',
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data?.message || 'Invalid or expired reset link');
          setLoading(false);
          return;
        }

        const data = await res.json();
        setEmail(data.email || '');
        setLoading(false);
      } catch (err) {
        setError('Failed to validate reset link');
        setLoading(false);
      }
    };

    validateToken();
  }, [token]);

  // Check if passwords match
  const passwordsMatch = password && confirmPassword && password === confirmPassword;
  const passwordMismatch = confirmPassword && password && password !== confirmPassword;

  // Form validation
  const isFormValid = isPasswordValid(password) && passwordsMatch;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Invalid reset link');
      return;
    }

    if (!isPasswordValid(password)) {
      setError('Password does not meet all requirements');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {
      const base = getRuntimeApiBase();
      const res = await fetch(`${base}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.message || 'Failed to reset password');
        return;
      }

      // Auto-login with the returned token
      if(data.customer){setCustomer(true);return;}
      if (data.token) {
        localStorage.setItem('token', data.token);
        if (data.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
        }
        setSuccess(true);
        // Redirect to home after 2 seconds
        setTimeout(() => {
          navigate('/home', { replace: true });
        }, 2000);
      } else {
        setError('Password reset successful, but failed to auto-login. Please log in manually.');
      }
    } catch (err) {
      setError('Failed to reset password. Please try again.');
    }
  };

  if(customer)return <main style={{maxWidth:480,margin:'12vh auto',padding:24}}><h1>Customer account ready</h1><p>Open the support portal address provided by your organisation and request a sign-in link with this email.</p></main>;
  if (loading) {
    return (
      <AuthPageLayout
        eyebrow="Account recovery"
        title="Validating reset link"
        description="Please wait..."
      />
    );
  }

  if (error && !token) {
    return (
      <AuthPageLayout
        eyebrow="Account recovery"
        title="Invalid reset link"
        error={error}
        footerLinks={
          <div style={{ textAlign: 'center' }}>
            <Link to="/forgot-password" style={authLink}>
              Request New Reset Link
            </Link>
            {' · '}
            <Link to="/login" style={authLink}>Return to Login</Link>
          </div>
        }
      />
    );
  }

  if (success) {
    return (
      <AuthPageLayout
        eyebrow="All set"
        title="Password updated"
        successContent={
          <div style={{ textAlign: 'center' }}>
            <p style={authSuccessText}>
              Your password has been reset successfully. You will be redirected to the home page shortly.
            </p>
            <Link to="/home" style={authLink}>Go to Home</Link>
          </div>
        }
      />
    );
  }

  const passwordWrapperStyle: React.CSSProperties = {
    position: 'relative',
    width: '100%',
  };

  const passwordInputStyle: React.CSSProperties = {
    ...authFieldInput,
    paddingRight: 44,
    width: '100%',
  };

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

  const matchIndicatorContainerStyle: React.CSSProperties = {
    marginTop: 4,
    marginBottom: 8,
  };

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Choose a new password"
      description={`Enter a new password for ${email}.`}
      error={error}
      as="form"
      onSubmit={onSubmit}
      footerLinks={
        <div style={{ textAlign: 'center' }}>
          Remember your password? <Link to="/login" style={authLink}>Login</Link>
        </div>
      }
    >
      <AuthField label="New Password" icon={LockKeyhole} required>
        <div style={passwordWrapperStyle}>
          <input
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="New Password *"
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
        <AuthField label="Confirm Password" icon={LockKeyhole} required>
          <div style={passwordWrapperStyle}>
            <input
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="Confirm Password *"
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
        {confirmPassword && (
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
        )}
      </div>

      <button type="submit" style={!isFormValid ? authButtonDisabled : authButton} disabled={!isFormValid}>
        Reset Password
      </button>
    </AuthPageLayout>
  );
}

