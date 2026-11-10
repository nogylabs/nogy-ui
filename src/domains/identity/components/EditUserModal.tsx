import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { getCurrentUser } from '../../../shared/lib/auth';
import { USER_ORIGIN_OPTIONS, type UserOriginValue } from '../lib/user-origin-labels';

type PasswordOption = 'none' | 'password' | 'email';

interface EditUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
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

export default function EditUserModal({ isOpen, onClose, onUpdated, user }: EditUserModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'USER' | 'ADMIN' | 'SYSTEM_ADMIN'>('USER');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState('');
  const [passwordOption, setPasswordOption] = useState<PasswordOption>('none');
  const [smtpEnabled, setSmtpEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [origin, setOrigin] = useState<UserOriginValue>('ADMIN_CREATED');

  const currentUser = getCurrentUser();
  const isSystemAdmin = currentUser?.globalRole === 'SYSTEM_ADMIN';
  const isAdmin = currentUser?.globalRole === 'ADMIN';
  const isEditingAdminUser = user?.globalRole === 'ADMIN';

  useEffect(() => {
    if (user) {
      setFullName(user.fullName?.trim() || '');
      setEmail(user.email || '');
      setRole((user.globalRole as 'USER' | 'ADMIN' | 'SYSTEM_ADMIN') || 'USER');
      setIsActive(user.emailVerified);
      setPassword('');
      setPasswordOption('none');
      setError('');
      const o = user.origin as UserOriginValue | undefined;
      setOrigin(
        o && USER_ORIGIN_OPTIONS.some((opt) => opt.value === o) ? o : 'ADMIN_CREATED',
      );
    }
  }, [user]);

  useEffect(() => {
    if (!isOpen) return;
    fetchSmtpStatus();
  }, [isOpen]);

  const fetchSmtpStatus = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setSmtpEnabled(data?.smtpEnabled || false);
      }
    } catch (err) {
      console.error('Failed to fetch SMTP status:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user) return;

    if (!email) {
      setError('Email is required');
      return;
    }

    if (passwordOption === 'password' && !password) {
      setError('Password is required when "Set password now" is selected');
      return;
    }

    setLoading(true);

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const body: Record<string, unknown> = {
        fullName: fullName.trim(),
        email,
        globalRole: role,
        emailVerified: isActive,
      };

      if (passwordOption === 'password') {
        body.password = password;
      }
      if (passwordOption === 'email') {
        body.sendEmail = true;
      }
      if (isSystemAdmin) {
        body.origin = origin;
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
              style={inputStyle}
            />
          </div>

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
            <label style={labelStyle}>Role</label>
            <select
              value={role}
              onChange={(e) => {
                const newRole = e.target.value as 'USER' | 'ADMIN' | 'SYSTEM_ADMIN';
                if (isAdmin && isEditingAdminUser && newRole === 'SYSTEM_ADMIN') {
                  return;
                }
                setRole(newRole);
              }}
              style={inputStyle}
            >
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
              {!(isAdmin && isEditingAdminUser) && (
                <option value="SYSTEM_ADMIN">System Admin</option>
              )}
            </select>
          </div>

          <div style={checkboxRowStyle}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              id="editIsActive"
            />
            <label htmlFor="editIsActive" style={{ fontSize: 14, cursor: 'pointer' }}>
              Active (Email Verified)
            </label>
          </div>

          <div>
            <label style={labelStyle}>Source of creation</label>
            {isSystemAdmin ? (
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
                  style={{ ...radioLabelStyle, cursor: smtpEnabled ? 'pointer' : 'not-allowed' }}
                >
                  {smtpEnabled
                    ? 'Send password reset email'
                    : 'Send password reset email (SMTP not configured)'}
                </label>
              </div>
            </div>
          </div>

          {passwordOption === 'password' && (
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
          )}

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
              Use archive, restore, or delete on Manage Users to change lifecycle (not available on your own row).
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button type="submit" style={submitBtnStyle} disabled={loading}>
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
  background: 'var(--ng-surface-panel, #fff)',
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
