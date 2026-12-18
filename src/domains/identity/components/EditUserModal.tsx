import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { USER_ORIGIN_OPTIONS, type UserOriginValue } from '../lib/user-origin-labels';
import {
  NO_ACTIONS,
  type AdminUserAllowedActions,
  type AdminUserRole,
} from '../lib/admin-user-actions';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type PasswordOption = 'none' | 'password' | 'email';

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  allowedActions?: AdminUserAllowedActions;
  user: {
    id: string;
    email: string | null;
    fullName?: string | null;
    globalRole: string;
    emailVerified: boolean;
    isAccountEnabled?: boolean;
    lifecycleStatus?: 'ACTIVE' | 'ARCHIVED' | 'ANONYMIZED';
    origin?: string;
  } | null;
}

const ROLE_LABELS: Record<AdminUserRole, string> = {
  CUSTOMER: 'Customer (portal only)',
  USER: 'User',
  ADMIN: 'Admin',
  SYSTEM_ADMIN: 'System Admin',
};

export default function EditUserModal({
  isOpen,
  onClose,
  onUpdated,
  user,
  allowedActions = NO_ACTIONS,
}: EditUserModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminUserRole>('USER');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState('');
  const [passwordOption, setPasswordOption] = useState<PasswordOption>('none');
  const [smtpEnabled, setSmtpEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [origin, setOrigin] = useState<UserOriginValue>('ADMIN_CREATED');

  useCancelOnEscape(isOpen, onClose);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName?.trim() || '');
      setEmail(user.email || '');
      setRole((user.globalRole as AdminUserRole) || 'USER');
      setIsActive(user.emailVerified);
      setPassword('');
      setPasswordOption('none');
      setError('');
      const o = user.origin as UserOriginValue | undefined;
      setOrigin(o && USER_ORIGIN_OPTIONS.some((opt) => opt.value === o) ? o : 'ADMIN_CREATED');
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen) return;
    void fetchSmtpStatus();
  }, [isOpen]);

  const fetchSmtpStatus = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setSmtpEnabled(data?.smtpEnabled || false);
      }
    } catch (err) {
      console.error('Failed to fetch SMTP status:', err);
    }
  };

  const roleOptions: AdminUserRole[] = (() => {
    const fromServer = allowedActions.assignableRoles?.length
      ? [...allowedActions.assignableRoles]
      : [];
    const current = (user?.globalRole as AdminUserRole) || 'USER';
    if (!fromServer.includes(current)) fromServer.unshift(current);
    return fromServer.length ? fromServer : [current];
  })();

  const showPasswordBlock = allowedActions.setPassword || allowedActions.sendPasswordReset;
  const anyLocked =
    !allowedActions.editFullName ||
    !allowedActions.editEmail ||
    !allowedActions.editRole ||
    !allowedActions.setPassword;

  const originalFullName = user?.fullName?.trim() || '';
  const originalEmail = user?.email || '';
  const originalRole = (user?.globalRole as AdminUserRole) || 'USER';
  const originalVerified = Boolean(user?.emailVerified);
  const originalOrigin = (user?.origin as UserOriginValue | undefined) || 'ADMIN_CREATED';

  const hasAllowedChange =
    (allowedActions.editFullName && fullName.trim() !== originalFullName) ||
    (allowedActions.editEmail && email !== originalEmail) ||
    (allowedActions.editRole && role !== originalRole) ||
    (allowedActions.editEmailVerified && isActive !== originalVerified) ||
    (allowedActions.changeOrigin && origin !== originalOrigin) ||
    (allowedActions.setPassword && passwordOption === 'password' && Boolean(password)) ||
    (allowedActions.sendPasswordReset && passwordOption === 'email');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) return;

    if (allowedActions.editEmail && !email) {
      setError('Email is required');
      return;
    }
    if (passwordOption === 'password' && allowedActions.setPassword && !password) {
      setError('Password is required when "Set password now" is selected');
      return;
    }

    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const body: Record<string, unknown> = {};

      if (allowedActions.editFullName && fullName.trim() !== originalFullName) {
        body.fullName = fullName.trim();
      }
      if (allowedActions.editEmail && email !== originalEmail) {
        body.email = email;
      }
      if (allowedActions.editRole && role !== originalRole) {
        body.globalRole = role;
      }
      if (allowedActions.editEmailVerified && isActive !== originalVerified) {
        body.emailVerified = isActive;
      }
      if (allowedActions.changeOrigin && origin !== originalOrigin) {
        body.origin = origin;
      }
      if (allowedActions.setPassword && passwordOption === 'password') {
        body.password = password;
      }
      if (allowedActions.sendPasswordReset && passwordOption === 'email') {
        body.sendEmail = true;
      }

      if (Object.keys(body).length === 0) {
        setLoading(false);
        onClose();
        return;
      }

      const response = await fetch(`${base}/api/system/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to update user');
        setLoading(false);
        return;
      }

      setLoading(false);
      onUpdated?.();
      onClose();
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  if (!isOpen || !user) return null;

  const disabledInput = (enabled: boolean): React.CSSProperties =>
    enabled ? inputStyle : { ...inputStyle, background: '#F9FAFB', color: '#667085' };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Edit User</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
          {error && <div style={errorStyle}>{error}</div>}

          <div>
            <label style={labelStyle}>Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Display name"
              style={disabledInput(allowedActions.editFullName)}
              disabled={!allowedActions.editFullName}
            />
          </div>

          <div>
            <label style={labelStyle}>Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@example.com"
              style={disabledInput(allowedActions.editEmail)}
              disabled={!allowedActions.editEmail}
              required={allowedActions.editEmail}
            />
          </div>

          <div>
            <label style={labelStyle}>Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminUserRole)}
              style={disabledInput(allowedActions.editRole)}
              disabled={!allowedActions.editRole}
            >
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r] || r}
                </option>
              ))}
            </select>
          </div>

          <div style={{ ...checkboxRowStyle, opacity: allowedActions.editEmailVerified ? 1 : 0.6 }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              id="editIsActive"
              disabled={!allowedActions.editEmailVerified}
            />
            <label
              htmlFor="editIsActive"
              style={{
                fontSize: 14,
                cursor: allowedActions.editEmailVerified ? 'pointer' : 'not-allowed',
              }}
            >
              Active (Email Verified)
            </label>
          </div>

          <div>
            <label style={labelStyle}>Source of creation</label>
            {allowedActions.changeOrigin ? (
              <select
                value={origin}
                onChange={(e) => setOrigin(e.target.value as UserOriginValue)}
                style={inputStyle}
              >
                {USER_ORIGIN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                readOnly
                value={USER_ORIGIN_OPTIONS.find((o) => o.value === origin)?.label ?? origin}
                style={{ ...inputStyle, background: '#F9FAFB', color: '#667085' }}
              />
            )}
          </div>

          {showPasswordBlock ? (
            <div style={radioGroupStyle}>
              <label style={labelStyle}>Password Setup</label>
              <div style={radioOptionsStyle}>
                <div style={radioRowStyle}>
                  <input
                    type="radio"
                    checked={passwordOption === 'none'}
                    onChange={() => setPasswordOption('none')}
                    id="editPasswordNone"
                    name="editPasswordOption"
                  />
                  <label htmlFor="editPasswordNone" style={radioLabelStyle}>
                    No password change
                  </label>
                </div>
                {allowedActions.setPassword ? (
                  <div style={radioRowStyle}>
                    <input
                      type="radio"
                      checked={passwordOption === 'password'}
                      onChange={() => setPasswordOption('password')}
                      id="editSetPassword"
                      name="editPasswordOption"
                    />
                    <label htmlFor="editSetPassword" style={radioLabelStyle}>
                      Set password now
                    </label>
                  </div>
                ) : null}
                {allowedActions.sendPasswordReset ? (
                  <div style={{ ...radioRowStyle, opacity: smtpEnabled ? 1 : 0.5 }}>
                    <input
                      type="radio"
                      checked={passwordOption === 'email'}
                      onChange={() => setPasswordOption('email')}
                      id="editSendResetEmail"
                      name="editPasswordOption"
                      disabled={!smtpEnabled}
                    />
                    <label
                      htmlFor="editSendResetEmail"
                      style={{
                        ...radioLabelStyle,
                        cursor: smtpEnabled ? 'pointer' : 'not-allowed',
                      }}
                    >
                      {smtpEnabled
                        ? 'Send password reset email'
                        : 'Send password reset email (SMTP not configured)'}
                    </label>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {passwordOption === 'password' && allowedActions.setPassword ? (
            <div>
              <label style={labelStyle}>Password *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                style={inputStyle}
                required
              />
            </div>
          ) : null}

          {anyLocked && allowedActions.lockedReason ? (
            <div style={{ fontSize: 13, color: '#667085', lineHeight: 1.45 }}>
              <p style={{ margin: 0 }}>{allowedActions.lockedReason}</p>
              {allowedActions.edit && !allowedActions.editEmail ? (
                <p style={{ margin: '8px 0 0' }}>
                  <Link to="/account" style={{ color: '#2563EB' }} onClick={onClose}>
                    Open My account
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}

          <div style={{ padding: '12px 0', borderTop: '1px solid #EAECF0' }}>
            <span style={{ ...labelStyle, marginBottom: 4 }}>Lifecycle</span>
            <p style={{ margin: 0, fontSize: 14, color: '#344054' }}>
              {user.lifecycleStatus === 'ANONYMIZED'
                ? 'Anonymized — account deleted, history preserved'
                : user.lifecycleStatus === 'ARCHIVED'
                  ? 'Archived — cannot sign in until restored'
                  : user.emailVerified
                    ? 'Active'
                    : 'Active (pending email verification)'}
            </p>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: '#667085' }}>
              Use archive, restore, or delete on Manage Users to change lifecycle (not available on your
              own row).
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button
              type="submit"
              style={submitBtnStyle}
              disabled={loading || !hasAllowedChange}
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(16, 24, 40, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  padding: 16,
};

const modalStyle: React.CSSProperties = {
  background: '#fff',
  borderRadius: 12,
  width: '100%',
  maxWidth: 480,
  maxHeight: '90vh',
  overflow: 'auto',
  padding: 24,
  boxShadow: '0 20px 24px -4px rgba(16, 24, 40, 0.08)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 16,
};

const closeBtnStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  fontSize: 14,
  boxSizing: 'border-box',
};

const checkboxRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
};

const radioGroupStyle: React.CSSProperties = { display: 'grid', gap: 8 };
const radioOptionsStyle: React.CSSProperties = { display: 'grid', gap: 8 };
const radioRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
const radioLabelStyle: React.CSSProperties = { fontSize: 14, cursor: 'pointer' };

const errorStyle: React.CSSProperties = {
  background: '#FEF3F2',
  color: '#B42318',
  padding: '10px 12px',
  borderRadius: 8,
  fontSize: 13,
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  borderRadius: 8,
  border: '1px solid #D0D5DD',
  background: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const submitBtnStyle: React.CSSProperties = {
  padding: '10px 16px',
  borderRadius: 8,
  border: 'none',
  background: '#2563EB',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
