import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import ModalShell from './ModalShell';
import ActionButton from '../../../../shared/components/ActionButton';
import { showToast } from '../../../../shared/components/toast';
import { authInput } from '../auth/AuthStyles';
import { logout } from '../../../../shared/lib/auth';

export default function DeleteAccountModal({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentPassword || submitting) return;

    setSubmitting(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/auth/me/delete-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        credentials: 'include',
        body: JSON.stringify({ currentPassword }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = data?.message || 'Failed to delete account';
        setError(msg);
        showToast({ variant: 'red', message: msg });
        return;
      }

      showToast({
        variant: 'green',
        message:
          'Account deleted. You may register again with the same email using a new password.',
      });
      onClose();
      logout();
    } catch {
      const msg = 'Failed to delete account. Please try again.';
      setError(msg);
      showToast({ variant: 'red', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
      <ActionButton text="Cancel" color="gray" onClick={onClose} enabled={!submitting} />
      <ActionButton
        text="Delete my account"
        color="danger"
        type="submit"
        form="delete-account-form"
        enabled={!submitting && currentPassword.length > 0}
      />
    </div>
  );

  return (
    <ModalShell title="Delete account" onClose={onClose} footer={footer}>
      <form
        id="delete-account-form"
        onSubmit={(e) => {
          void onSubmit(e);
        }}
      >
      <div style={{ fontSize: 14, color: '#344054', lineHeight: 1.55, marginBottom: 16 }}>
        <p style={{ margin: '0 0 12px' }}>Your account will be permanently deleted.</p>
        <p style={{ margin: '0 0 12px' }}>
          You will lose access to NoGira and will no longer be able to sign in with your current
          password on this account.
        </p>
        <p style={{ margin: 0 }}>This action cannot be undone.</p>
      </div>

      <label style={{ display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 8 }} htmlFor="delete-account-password">
        Current password
      </label>
      <div style={{ position: 'relative' }}>
        <input
          id="delete-account-password"
          type={showPassword ? 'text' : 'password'}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          style={{ ...authInput, paddingRight: 40 }}
          autoComplete="current-password"
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          style={{
            position: 'absolute',
            right: 10,
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#667085',
          }}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {error ? <p style={{ color: '#B42318', fontSize: 13, marginTop: 12 }}>{error}</p> : null}
      </form>
    </ModalShell>
  );
}
