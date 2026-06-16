import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit, Trash2, Plus, ShieldCheck, Search, RotateCcw } from 'lucide-react';
import AddUserModal from '../components/AddUserModal';
import EditUserModal from '../components/EditUserModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import { getCurrentUser } from '../../../shared/lib/auth';
import { showToast } from '../../../shared/components/toast';
import { userOriginLabel } from '../lib/user-origin-labels';

type LifecycleTab = 'ALL' | 'ACTIVE' | 'ARCHIVED';

type User = {
  id: string;
  email: string | null;
  fullName?: string | null;
  emailVerified: boolean;
  globalRole: string;
  createdAt: string;
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED' | 'ANONYMIZED';
  origin?: string;
  isAccountEnabled?: boolean;
};

type InstanceLifecyclePolicy = {
  allowUserArchiving: boolean;
  allowUserAnonymization: boolean;
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function lifecycleStatusLabel(user: User): { text: string; bg: string; color: string } {
  if (user.lifecycleStatus === 'ANONYMIZED') {
    return { text: 'Anonymized', bg: '#F2F4F7', color: '#475467' };
  }
  if (user.lifecycleStatus === 'ARCHIVED') {
    return { text: 'Archived', bg: '#FFFAEB', color: '#B54708' };
  }
  if (!user.emailVerified) {
    return { text: 'Pending', bg: '#FEF3F2', color: '#B42318' };
  }
  return { text: 'Active', bg: '#ECFDF5', color: '#027A48' };
}

function displayFullName(user: User): string {
  return user.fullName?.trim() || '—';
}

function displayEmail(user: User): string {
  if (user.lifecycleStatus === 'ANONYMIZED') {
    return '—';
  }
  return user.email || '—';
}

export default function ManageUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [lifecycleTab, setLifecycleTab] = useState<LifecycleTab>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [policy, setPolicy] = useState<InstanceLifecyclePolicy>({
    allowUserArchiving: true,
    allowUserAnonymization: true,
  });
  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [archiveUser, setArchiveUser] = useState<User | null>(null);
  const [restoreUser, setRestoreUser] = useState<User | null>(null);
  const [anonymizeUser, setAnonymizeUser] = useState<User | null>(null);
  const [anonymizeWarningBullets, setAnonymizeWarningBullets] = useState<string[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [anonymizeLoading, setAnonymizeLoading] = useState(false);

  const sessionUser = getCurrentUser();

  const fetchPolicy = useCallback(async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/system/settings`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      setPolicy({
        allowUserArchiving: data?.allowUserArchiving ?? true,
        allowUserAnonymization: data?.allowUserAnonymization ?? true,
      });
    } catch {
      /* keep defaults */
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const lc = lifecycleTab.toLowerCase();
      const response = await fetch(`${base}/api/system/users?lifecycle=${lc}`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await response.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [lifecycleTab]);

  useEffect(() => {
    void fetchPolicy();
  }, [fetchPolicy]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return users;
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const email = (u.email || '').toLowerCase();
      const name = (u.fullName || '').toLowerCase();
      const origin = userOriginLabel(u.origin).toLowerCase();
      return email.includes(q) || name.includes(q) || origin.includes(q);
    });
  }, [searchQuery, users]);

  const handleAnonymizeClick = (user: User) => {
    setAnonymizeUser(user);
    setAnonymizeWarningBullets([]);

    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    fetch(`${base}/api/system/users/${user.id}/usage`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const bullets: string[] = [];
        if (typeof data.reportedActivities === 'number' && data.reportedActivities > 0) {
          bullets.push(`${data.reportedActivities} activities reported by this user`);
        }
        if (typeof data.assignedActivities === 'number' && data.assignedActivities > 0) {
          bullets.push(`${data.assignedActivities} activities assigned to this user`);
        }
        if (typeof data.createdActivities === 'number' && data.createdActivities > 0) {
          bullets.push(`${data.createdActivities} activities created by this user`);
        }
        setAnonymizeWarningBullets(bullets);
      })
      .catch(() => {});
  };

  const handleConfirmArchive = async () => {
    if (!archiveUser) return;
    setArchiveLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/system/users/${archiveUser.id}/archive`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ variant: 'red', message: data?.message || 'Failed to archive user' });
        return;
      }
      showToast({ variant: 'yellow', message: 'User archived', icon: { name: 'Archive' } });
      setArchiveUser(null);
      await fetchUsers();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setArchiveLoading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreUser) return;
    setRestoreLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/system/users/${restoreUser.id}/restore`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ variant: 'red', message: data?.message || 'Failed to restore user' });
        return;
      }
      showToast({ variant: 'green', message: 'User restored', icon: { name: 'User' } });
      setRestoreUser(null);
      await fetchUsers();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setRestoreLoading(false);
    }
  };

  const handleConfirmAnonymize = async () => {
    if (!anonymizeUser) return;
    setAnonymizeLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/system/users/${anonymizeUser.id}/anonymize`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ variant: 'red', message: data?.message || 'Failed to delete user' });
        return;
      }
      showToast({ variant: 'yellow', message: 'User deleted', icon: { name: 'Trash2' } });
      setAnonymizeUser(null);
      await fetchUsers();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setAnonymizeLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading users...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Manage Users</h2>
          <p style={{ color: '#667085', fontSize: 14 }}>Directory: <strong>Local</strong></p>
        </div>
        <button style={createBtnStyle} onClick={() => setAddUserModalOpen(true)}>
          <Plus size={16} />
          Add User
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Search and filter user accounts. Active users are listed by default; archive to block sign-in, restore from
        Archived, or permanently delete (anonymize) from any non-anonymized row.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 520 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search users by email or name..."
            style={searchInputStyle}
          />
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <ActionToggleButton text="All" selected={lifecycleTab === 'ALL'} onClick={() => setLifecycleTab('ALL')} />
          <ActionToggleButton text="Active" selected={lifecycleTab === 'ACTIVE'} onClick={() => setLifecycleTab('ACTIVE')} />
          <ActionToggleButton
            text="Archived"
            selected={lifecycleTab === 'ARCHIVED'}
            onClick={() => setLifecycleTab('ARCHIVED')}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No users in this view. Try another tab or clear the search filter.
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={headerCellStyle}>Full name</th>
                <th style={headerCellStyle}>Email</th>
                <th style={headerCellStyle}>Role</th>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Source</th>
                <th style={headerCellStyle}>Created</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => {
                const isSelf = sessionUser?.id === user.id;
                const archived = user.lifecycleStatus === 'ARCHIVED';
                const anonymized = user.lifecycleStatus === 'ANONYMIZED';
                const status = lifecycleStatusLabel(user);
                const rowDimmed = archived || anonymized;

                return (
                  <tr key={user.id} style={rowDimmed ? { ...rowStyle, opacity: 0.72 } : rowStyle}>
                    <td style={cellStyle}>
                      <div style={{ fontWeight: 500, color: '#111827' }}>{displayFullName(user)}</div>
                    </td>
                    <td style={cellStyle}>
                      <div style={{ color: '#475467' }}>{displayEmail(user)}</div>
                    </td>
                    <td style={cellStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {(user.globalRole === 'SYSTEM_ADMIN' || user.globalRole === 'ADMIN') && (
                          <ShieldCheck
                            size={14}
                            color={user.globalRole === 'SYSTEM_ADMIN' ? '#7C3AED' : '#3B82F6'}
                          />
                        )}
                        <span
                          style={{
                            fontWeight: user.globalRole === 'SYSTEM_ADMIN' || user.globalRole === 'ADMIN' ? 600 : 400,
                          }}
                        >
                          {user.globalRole === 'SYSTEM_ADMIN'
                            ? 'System Admin'
                            : user.globalRole === 'ADMIN'
                              ? 'Admin'
                              : 'User'}
                        </span>
                      </div>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ ...badgeStyle, background: status.bg, color: status.color }}>{status.text}</span>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ fontSize: 13, color: '#475467' }}>{userOriginLabel(user.origin)}</span>
                    </td>
                    <td style={cellStyle}>{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
                        {!archived && !anonymized ? (
                          <ActionIconButton icon={Edit} onClick={() => setEditUser(user)} title="Edit user" />
                        ) : null}
                        {!isSelf && !anonymized ? (
                          archived ? (
                            <>
                              <ActionIconButton
                                icon={RotateCcw}
                                onClick={() => setRestoreUser(user)}
                                title="Restore user"
                              />
                              {policy.allowUserAnonymization ? (
                                <ActionIconButton
                                  icon={Trash2}
                                  onClick={() => handleAnonymizeClick(user)}
                                  title="Delete user"
                                  color="#F04438"
                                />
                              ) : null}
                            </>
                          ) : policy.allowUserArchiving ? (
                            <ActionIconButton
                              icon={Trash2}
                              onClick={() => setArchiveUser(user)}
                              title="Archive user"
                              color="#F79009"
                            />
                          ) : null
                        ) : isSelf ? (
                          <span style={{ fontSize: 12, color: '#98A2B3' }} title="You cannot change your own lifecycle here">
                            —
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AddUserModal
        isOpen={addUserModalOpen}
        onClose={() => setAddUserModalOpen(false)}
        onCreated={() => {
          void fetchUsers();
          setAddUserModalOpen(false);
        }}
      />

      <EditUserModal
        isOpen={!!editUser}
        onClose={() => setEditUser(null)}
        onUpdated={() => {
          void fetchUsers();
          setEditUser(null);
        }}
        user={editUser}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(archiveUser)}
        title="Archive user?"
        requireTypedConfirm={false}
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            This user will be <strong>archived</strong> and will not be able to sign in until restored. Their data and
            history remain in the system.
          </p>
        }
        itemLabel={archiveUser?.email || archiveUser?.fullName || ''}
        confirmButtonLabel="Archive user"
        loading={archiveLoading}
        onCancel={() => setArchiveUser(null)}
        onConfirm={() => void handleConfirmArchive()}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(restoreUser)}
        title="Restore user?"
        requireTypedConfirm={false}
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Restore <strong>{restoreUser?.email}</strong> to active status? They will be able to sign in again.
          </p>
        }
        itemLabel={restoreUser?.email || ''}
        confirmButtonLabel="Restore user"
        loading={restoreLoading}
        onCancel={() => setRestoreUser(null)}
        onConfirm={() => void handleConfirmRestore()}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(anonymizeUser)}
        title="Delete user"
        message={
          <div style={{ marginTop: 12, color: '#344054' }}>
            <p style={{ margin: '0 0 12px' }}>
              This permanently deletes the user account <strong>{anonymizeUser?.email}</strong>. They will no longer be
              able to sign in. Activities, comments, wiki pages, and audit history attributed to this user will remain.
            </p>
            <p style={{ margin: 0 }}>This action cannot be undone.</p>
          </div>
        }
        itemLabel={anonymizeUser?.email || ''}
        confirmLabel="Type the user's email to confirm:"
        confirmPlaceholder={anonymizeUser?.email || ''}
        warningBullets={anonymizeWarningBullets}
        confirmButtonLabel="Delete user"
        loading={anonymizeLoading}
        onCancel={() => setAnonymizeUser(null)}
        onConfirm={() => void handleConfirmAnonymize()}
      />
    </div>
  );
}

import {
  settingsBadgeStyle as badgeStyle,
  settingsCellStyle as cellStyle,
  settingsCreateBtnStyle as createBtnStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};
