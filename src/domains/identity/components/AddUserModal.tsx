import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

interface AddUserModalProps {
  manualInvitations: boolean;
  onClose: () => void;
  onCreated?: () => void;
  /** Roles the viewer may create (from GET /api/system/users viewer). */
  creatableRoles?: Array<'USER' | 'ADMIN' | 'SYSTEM_ADMIN' | 'CUSTOMER'>;
}

const ROLE_LABELS: Record<'USER' | 'ADMIN' | 'SYSTEM_ADMIN' | 'CUSTOMER', string> = {
  CUSTOMER: 'Customer (portal only)',
  USER: 'User',
  ADMIN: 'Admin',
  SYSTEM_ADMIN: 'System Admin',
};

const EMAIL_LABELS = {
  checking: 'Checking email configuration…',
  enabled: 'Send email invitation',
  disabled: 'Send email invitation (SMTP not configured)',
  unavailable: 'Could not check email configuration',
};

export default function AddUserModal({ manualInvitations, onClose, onCreated, creatableRoles }: AddUserModalProps) {
  const roleOptions = creatableRoles && creatableRoles.length > 0 ? creatableRoles : (['USER'] as const);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [passwordOption, setPasswordOption] = useState<'password' | 'email' | 'manual'>('password');
  const [role, setRole] = useState<'USER' | 'ADMIN' | 'SYSTEM_ADMIN' | 'CUSTOMER'>('USER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [smtpStatus, setSmtpStatus] = useState<keyof typeof EMAIL_LABELS>('checking');
  const smtpEnabled = smtpStatus === 'enabled';
  useCancelOnEscape(!loading, onClose);

  // Settings control availability only. The administrator chooses the setup method.
  useEffect(() => {
    if (manualInvitations) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function checkSmtp() {
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const response = await fetch(`${base}/api/system/settings`, { credentials: 'include', signal });
        if (!response.ok) throw new Error('Settings unavailable');
        const data = await response.json();
        if (!signal.aborted) setSmtpStatus(data?.smtpEnabled === true ? 'enabled' : 'disabled');
      } catch {
        if (!signal.aborted) setSmtpStatus('unavailable');
      }
    }
    void checkSmtp();
    return () => controller.abort();
  }, [manualInvitations]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('Email is required');
      return;
    }

    if (passwordOption === 'password' && !password) {
      setError('Password is required when "Set password" option is selected');
      return;
    }

    setLoading(true);

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/system/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        credentials: 'include',
        body: JSON.stringify({
          email,
          fullName,
          password: passwordOption === 'password' ? password : null,
          globalRole: role,
          sendEmail: passwordOption === 'email',
          manualInvitation: passwordOption === 'manual',
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to create user');
        setLoading(false);
        return;
      }

      onCreated?.();
      onClose();
    } catch (err) {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div style={overlayStyle} onClick={loading ? undefined : onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="add-user-title" style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 id="add-user-title" style={{ fontSize: 18, fontWeight: 600 }}>Add User</h3>
          <button aria-label="Close" disabled={loading} onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
          {error && <div style={errorStyle}>{error}</div>}

          <div>
            <label style={labelStyle}>Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              style={inputStyle}
              required
            />
          </div>

          <div>
            <label style={labelStyle}>Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="John Doe"
              style={inputStyle}
            />
          </div>

          {/* Role selector */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 }}>
              Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' }}
            >
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>

          <div style={radioGroupStyle}>
            <label style={labelStyle}>Password Setup</label>
            <div style={radioOptionsStyle}>
              <div style={radioRowStyle}>
                <input
                  type="radio"
                  checked={passwordOption === 'password'}
                  onChange={() => setPasswordOption('password')}
                  id="setPassword"
                  name="passwordOption"
                />
                <label htmlFor="setPassword" style={radioLabelStyle}>
                  Set password now
                </label>
              </div>
              {manualInvitations ? (
                <div style={radioRowStyle}>
                  <input
                    type="radio"
                    checked={passwordOption === 'manual'}
                    onChange={() => setPasswordOption('manual')}
                    id="manualInvitation"
                    name="passwordOption"
                  />
                  <label htmlFor="manualInvitation" style={radioLabelStyle}>
                    Create invitation link to copy from Manage Users
                  </label>
                </div>
              ) : (
                <div style={{ ...radioRowStyle, opacity: smtpEnabled ? 1 : 0.5 }}>
                  <input
                    type="radio"
                    checked={passwordOption === 'email'}
                    onChange={() => setPasswordOption('email')}
                    id="sendEmail"
                    name="passwordOption"
                    disabled={!smtpEnabled}
                  />
                  <label htmlFor="sendEmail" style={{ ...radioLabelStyle, cursor: smtpEnabled ? 'pointer' : 'not-allowed' }}>
                    <span aria-live="polite">{EMAIL_LABELS[smtpStatus]}</span>
                  </label>
                </div>
              )}
            </div>
          </div>

          {passwordOption === 'password' && (
            <div>
              <label style={labelStyle}>Password *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                style={inputStyle}
                required
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button type="submit" style={submitBtnStyle} disabled={loading}>
              {loading ? 'Creating...' : 'Add User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 2000,
};

const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 500,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 20,
};

const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 500,
  marginBottom: 6,
  color: '#344054',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};

const checkboxRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const radioGroupStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

const radioOptionsStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: '12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FAFBFC',
};

const radioRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const radioLabelStyle: React.CSSProperties = {
  fontSize: 14,
  cursor: 'pointer',
  color: '#344054',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const submitBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: 'none',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const errorStyle: React.CSSProperties = {
  background: '#FEF3F2',
  color: '#B42318',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
};

