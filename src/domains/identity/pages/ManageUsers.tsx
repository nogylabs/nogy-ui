import { useEffect, useState } from 'react';
import { Edit, Trash2, Plus, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import AddUserModal from '../components/AddUserModal';
import EditUserModal from '../components/EditUserModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { getCurrentUser } from '../../../shared/lib/auth';

type User = {
  id: string;
  email: string;
  emailVerified: boolean;
  globalRole: string;
  createdAt: string;
  /** NG-111 — when omitted (legacy API), treat as true */
  isAccountEnabled?: boolean;
};

export default function ManageUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [deleteUser, setDeleteUser] = useState<User | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<string[]>([]);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [accountToggleUserId, setAccountToggleUserId] = useState<string | null>(null);

  const sessionUser = getCurrentUser();

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/users`, { credentials: 'include' });
      const data = await response.json();
      setUsers(data || []);
    } catch (error) {
      console.error('Failed to fetch users:', error);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (user: User) => {
    setEditUser(user);
  };

  const handleDeleteClick = (user: User) => {
    setDeleteUser(user);
    setDeleteConfirmText('');
    setDeleteWarningBullets([]);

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
        setDeleteWarningBullets(bullets);
      })
      .catch(() => {});
  };

  const accountEnabled = (u: User) => u.isAccountEnabled !== false;

  const handleAccountToggle = async (user: User, nextEnabled: boolean) => {
    if (user.id === sessionUser?.id) {
      return;
    }
    try {
      setAccountToggleUserId(user.id);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isAccountEnabled: nextEnabled }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        alert(data?.message || 'Failed to update account status');
        return;
      }
      await fetchUsers();
    } catch (e) {
      console.error(e);
      alert('Network error. Please try again.');
    } finally {
      setAccountToggleUserId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteUser || deleteConfirmText !== deleteUser.email) {
      return;
    }

    try {
      setDeleteLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/users/${deleteUser.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        alert('Failed to delete user');
        return;
      }

      setDeleteUser(null);
      setDeleteConfirmText('');
      fetchUsers();
    } catch (err) {
      console.error('Delete user error:', err);
      alert('Network error. Please try again.');
    } finally {
      setDeleteLoading(false);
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

      {users.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No users found.
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={headerCellStyle}>Email</th>
                <th style={headerCellStyle}>Role</th>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Created</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const enabled = accountEnabled(user);
                const isSelf = sessionUser?.id === user.id;
                const rowDimmed = !enabled;
                return (
                <tr key={user.id} style={rowDimmed ? { ...rowStyle, opacity: 0.55 } : rowStyle}>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 500, color: '#111827', opacity: enabled ? 1 : 0.85 }}>
                      {user.email}
                      {!enabled && (
                        <span style={{ fontSize: 12, color: '#F59E0B', marginLeft: 8 }}>(Disabled)</span>
                      )}
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {(user.globalRole === 'SYSTEM_ADMIN' || user.globalRole === 'ADMIN') && <ShieldCheck size={14} color={user.globalRole === 'SYSTEM_ADMIN' ? "#7C3AED" : "#3B82F6"} />}
                      <span style={{ fontWeight: (user.globalRole === 'SYSTEM_ADMIN' || user.globalRole === 'ADMIN') ? 600 : 400 }}>
                        {user.globalRole === 'SYSTEM_ADMIN' ? 'System Admin' : user.globalRole === 'ADMIN' ? 'Admin' : 'User'}
                      </span>
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <span style={{
                      ...badgeStyle,
                      background: user.emailVerified ? '#ECFDF5' : '#FEF3F2',
                      color: user.emailVerified ? '#027A48' : '#B42318',
                    }}>
                      {user.emailVerified ? 'Active' : 'Pending'}
                    </span>
                  </td>
                  <td style={cellStyle}>{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
                      {!isSelf &&
                        (accountToggleUserId === user.id ? (
                          <span style={{ fontSize: 13, color: '#667085', minWidth: 20 }}>…</span>
                        ) : enabled ? (
                          <ActionIconButton
                            icon={ToggleRight}
                            onClick={() => handleAccountToggle(user, false)}
                            title="Disable login for this user"
                            color="#10B981"
                          />
                        ) : (
                          <ActionIconButton
                            icon={ToggleLeft}
                            onClick={() => handleAccountToggle(user, true)}
                            title="Enable login for this user"
                          />
                        ))}
                      {isSelf && (
                        <span style={{ fontSize: 12, color: '#98A2B3', marginRight: 4 }} title="You cannot disable your own account">
                          —
                        </span>
                      )}
                      <ActionIconButton icon={Edit} onClick={() => handleEdit(user)} title="Edit user" />
                      <ActionIconButton icon={Trash2} onClick={() => handleDeleteClick(user)} title="Delete user" color="#F04438" />
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add User Modal */}
      <AddUserModal
        isOpen={addUserModalOpen}
        onClose={() => setAddUserModalOpen(false)}
        onCreated={() => {
          fetchUsers();
          setAddUserModalOpen(false);
        }}
      />

      {/* Edit User Modal */}
      <EditUserModal
        isOpen={!!editUser}
        onClose={() => setEditUser(null)}
        onUpdated={() => {
          fetchUsers();
          setEditUser(null);
        }}
        user={editUser}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteUser)}
        title="Delete User"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Are you sure you want to delete user <strong>"{deleteUser?.email}"</strong>?
          </p>
        }
        itemLabel={deleteUser?.email || ''}
        confirmLabel="Type the user's email to confirm:"
        confirmPlaceholder={deleteUser?.email || ''}
        warningBullets={deleteWarningBullets}
        confirmButtonLabel="Delete user"
        loading={deleteLoading}
        onCancel={() => setDeleteUser(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

const createBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '10px 16px',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
};

const tableContainerStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  overflow: 'hidden',
  marginTop: 20,
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const headerRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

const headerCellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textAlign: 'left',
};

const rowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
};

const cellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#344054',
};

const badgeStyle: React.CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 500,
  display: 'inline-block',
};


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
  background: '#fff',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 500,
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};

const cancelBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};

const deleteConfirmBtnStyle: React.CSSProperties = {
  padding: '10px 20px',
  border: 'none',
  borderRadius: 8,
  background: '#D92D20',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};


