import { useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { Eye, EyeOff, CheckCircle2, XCircle } from 'lucide-react';
import ModalShell from './ModalShell';
import ActionButton from '../../../../shared/components/ActionButton';
import { showToast } from '../../../../shared/components/toast';
import { authInput } from '../auth/AuthStyles';
import PasswordValidator from '../auth/PasswordValidator';
import { isPasswordValid } from '../../lib/passwordRules';

export default function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const passwordsMatch = password && confirmPassword && password === confirmPassword;
  const passwordMismatch = Boolean(confirmPassword && password && password !== confirmPassword);
  const formValid =
    currentPassword.length > 0 && isPasswordValid(password) && Boolean(passwordsMatch);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!formValid || submitting) return;

    setSubmitting(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/auth/me/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword: password, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data?.message || 'Failed to update password';
        setError(msg);
        showToast({ variant: 'red', message: msg });
        return;
      }
      showToast({ variant: 'green', message: data?.message || 'Password updated' });
      onClose();
    } catch {
      const msg = 'Failed to update password. Please try again.';
      setError(msg);
      showToast({ variant: 'red', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const passwordWrapperStyle: CSSProperties = { position: 'relative', width: '100%' };
  const passwordInputStyle: CSSProperties = { ...authInput, paddingRight: 40, width: '100%' };
  const eyeButtonStyle: CSSProperties = {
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
  const matchIndicatorContainerStyle: CSSProperties = { marginTop: 4, marginBottom: 8 };

  const formId = 'account-change-password-form';

  return (
    <ModalShell
      title="Change password"
      onClose={onClose}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} enabled={!submitting} />
          <ActionButton
            text={submitting ? 'Updating…' : 'Update password'}
            color="black"
            type="submit"
            form={formId}
            enabled={formValid && !submitting}
          />
        </div>
      }
    >
      {error ? (
        <div
          style={{
            background: '#FEF3F2',
            color: '#B42318',
            padding: '8px 10px',
            borderRadius: 8,
            fontSize: 13,
            marginBottom: 12,
          }}
        >
          {error}
        </div>
      ) : null}
      <form id={formId} onSubmit={onSubmit} style={{ display: 'grid', gap: 0 }}>
        <label style={labelStyle} htmlFor="acct-cur-pwd">
          Current password
        </label>
        <div style={passwordWrapperStyle}>
          <input
            id="acct-cur-pwd"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password *"
            type={showCurrent ? 'text' : 'password'}
            style={{ ...passwordInputStyle, marginBottom: 12 }}
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShowCurrent(!showCurrent)}
            style={eyeButtonStyle}
            aria-label={showCurrent ? 'Hide password' : 'Show password'}
          >
            {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <label style={labelStyle} htmlFor="acct-new-pwd">
          New password
        </label>
        <div style={passwordWrapperStyle}>
          <input
            id="acct-new-pwd"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password *"
            type={showPassword ? 'text' : 'password'}
            style={passwordInputStyle}
            autoComplete="new-password"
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

        <label style={{ ...labelStyle, marginTop: 8 }} htmlFor="acct-confirm-pwd">
          Confirm new password
        </label>
        <div>
          <div style={passwordWrapperStyle}>
            <input
              id="acct-confirm-pwd"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password *"
              type={showConfirmPassword ? 'text' : 'password'}
              style={{
                ...passwordInputStyle,
                borderColor: passwordMismatch ? '#EF4444' : passwordsMatch ? '#10B981' : '#EAECF0',
              }}
              autoComplete="new-password"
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
      </form>
    </ModalShell>
  );
}

const labelStyle: CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 6 };
