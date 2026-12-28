import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, Copy, Mail, RefreshCw, Edit, Filter, Lock, Plus, RotateCcw, Search, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import AddUserModal from '../components/AddUserModal';
import EditUserModal from '../components/EditUserModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { showToast } from '../../../shared/components/toast';
import { userOriginLabel } from '../lib/user-origin-labels';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';
import {
  actionsFor,
  DEFAULT_VIEWER,
  isSelectable,
  NO_ACTIONS,
  parseSystemUsersResponse,
  type AdminUserAllowedActions,
  type AdminUsersViewer,
} from '../lib/admin-user-actions';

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
  invitationAction?: 'copy' | 'renew' | 'resend';
  allowedActions?: AdminUserAllowedActions;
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
  const [viewer, setViewer] = useState<AdminUsersViewer>(DEFAULT_VIEWER);
  const [loading, setLoading] = useState(true);
  const [lifecycleTab, setLifecycleTab] = useState<LifecycleTab>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [policy, setPolicy] = useState<InstanceLifecyclePolicy>({
    allowUserArchiving: true,
    allowUserAnonymization: true,
  });
  const [addUserModalOpen, setAddUserModalOpen] = useState(false);
  const closeAddUserModal = useCallback(() => setAddUserModalOpen(false), []);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [archiveUser, setArchiveUser] = useState<User | null>(null);
  const [restoreUser, setRestoreUser] = useState<User | null>(null);
  const [anonymizeUser, setAnonymizeUser] = useState<User | null>(null);
  const [anonymizeWarningBullets, setAnonymizeWarningBullets] = useState<string[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [anonymizeLoading, setAnonymizeLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionsOpen, setActionsOpen] = useState(false);
  const [bulkArchiveOpen, setBulkArchiveOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null);

  const [inviting, setInviting] = useState<string | null>(null);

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
      // Load all lifecycles once so SegmentedTabs can show accurate counts (NG-738).
      const response = await fetch(`${base}/api/system/users?lifecycle=all`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await response.json();
      const parsed = parseSystemUsersResponse(data);
      setUsers(parsed.users as User[]);
      setViewer(parsed.viewer);
      setSelectedIds(new Set());
      setActionsOpen(false);
    } catch (error) {
      console.error('Failed to fetch users:', error);
      setUsers([]);
      setViewer(DEFAULT_VIEWER);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleInvitation = async (user: User) => {
    const action = user.invitationAction;
    if (!action || inviting) return;
    setInviting(user.id);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/users/${user.id}/invitation-link`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        cache: 'no-store',
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        if (response.status === 409 && action !== 'renew') void fetchUsers();
        showToast({ variant: 'red', message: response.status === 409 ? 'Invitation changed. Please try again.' : 'Unable to process invitation.' });
        return;
      }
      const result = await response.json();
      if (action === 'resend') {
        showToast({ variant: 'green', message: 'Invitation sent' });
      } else {
        if (!result.link || !navigator.clipboard) throw new Error();
        await navigator.clipboard.writeText(result.link);
        showToast({ variant: 'green', message: 'Invitation link copied' });
      }
    } catch {
      showToast({ variant: 'red', message: action === 'resend' ? 'Invitation failed.' : 'Could not copy the link. Check clipboard access and retry.' });
    } finally {
      setInviting(null);
      if (action === 'renew') void fetchUsers();
    }
  };

  useEffect(() => {
    void fetchPolicy();
  }, [fetchPolicy]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const searchedUsers = useMemo(() => {
    if (!searchQuery.trim()) return users;
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const email = (u.email || '').toLowerCase();
      const name = (u.fullName || '').toLowerCase();
      const origin = userOriginLabel(u.origin).toLowerCase();
      return email.includes(q) || name.includes(q) || origin.includes(q);
    });
  }, [searchQuery, users]);

  const tabCounts = useMemo(
    () => ({
      ALL: searchedUsers.length,
      ACTIVE: searchedUsers.filter((u) => u.lifecycleStatus === 'ACTIVE').length,
      ARCHIVED: searchedUsers.filter((u) => u.lifecycleStatus === 'ARCHIVED').length,
    }),
    [searchedUsers],
  );

  const filtered = useMemo(() => {
    if (lifecycleTab === 'ALL') return searchedUsers;
    if (lifecycleTab === 'ACTIVE') {
      return searchedUsers.filter((u) => u.lifecycleStatus === 'ACTIVE');
    }
    return searchedUsers.filter((u) => u.lifecycleStatus === 'ARCHIVED');
  }, [lifecycleTab, searchedUsers]);

  const pager = useClientTablePage(filtered);

  const selectableFiltered = useMemo(
    () => filtered.filter((u) => isSelectable(u, policy)),
    [filtered, policy],
  );

  const allSelectableSelected =
    selectableFiltered.length > 0 && selectableFiltered.every((u) => selectedIds.has(u.id));
  const someSelectableSelected = selectableFiltered.some((u) => selectedIds.has(u.id));

  useEffect(() => {
    const el = headerCheckboxRef.current;
    if (el) el.indeterminate = someSelectableSelected && !allSelectableSelected;
  }, [someSelectableSelected, allSelectableSelected]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(selectableFiltered.map((u) => u.id)));
  };

  const selectedUsers = useMemo(
    () => filtered.filter((u) => selectedIds.has(u.id)),
    [filtered, selectedIds],
  );

  const canBulkArchive =
    policy.allowUserArchiving && selectedUsers.some((u) => actionsFor(u).archive);
  const canBulkDelete =
    policy.allowUserAnonymization && selectedUsers.some((u) => actionsFor(u).anonymize);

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

  const handleBulkArchive = async () => {
    const targets = selectedUsers.filter((u) => actionsFor(u).archive);
    if (targets.length === 0) return;
    setBulkLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      let ok = 0;
      let fail = 0;
      for (const u of targets) {
        const res = await fetch(`${base}/api/system/users/${u.id}/archive`, {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(),
        });
        if (res.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 user archived' : `${ok} users archived`,
          icon: { name: 'Archive' },
        });
      }
      if (fail > 0) {
        showToast({ variant: 'red', message: `${fail} archive request(s) failed` });
      }
      setBulkArchiveOpen(false);
      await fetchUsers();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    const targets = selectedUsers.filter((u) => actionsFor(u).anonymize);
    if (targets.length === 0) return;
    setBulkLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      let ok = 0;
      let fail = 0;
      for (const u of targets) {
        const res = await fetch(`${base}/api/system/users/${u.id}/anonymize`, {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders(),
        });
        if (res.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 user deleted' : `${ok} users deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) {
        showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      }
      setBulkDeleteOpen(false);
      await fetchUsers();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const bulkArchiveCount = selectedUsers.filter((u) => actionsFor(u).archive).length;
  const bulkDeleteCount = selectedUsers.filter((u) => actionsFor(u).anonymize).length;

  if (loading) {
    return <div style={{ padding: 20 }}>Loading users...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Manage Users</h2>
        {viewer.canCreateUsers ? (
          <button style={createBtnStyle} onClick={() => setAddUserModalOpen(true)}>
            <Plus size={16} />
            Add User
          </button>
        ) : null}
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
        <SettingsListControls
          rangeStart={pager.rangeStart}
          rangeEnd={pager.rangeEnd}
          total={pager.total}
          pageIndex={pager.pageIndex}
          totalPages={pager.totalPages}
          pageSize={pager.pageSize}
          onPageSizeChange={pager.setPageSize}
          canPrev={pager.canPrev}
          canNext={pager.canNext}
          onPrev={pager.goPrev}
          onNext={pager.goNext}
          selectionCount={selectedIds.size}
          actionsOpen={actionsOpen}
          onActionsOpenChange={setActionsOpen}
          menuActions={[
            ...(policy.allowUserArchiving
              ? [
                  {
                    key: 'archive',
                    label: 'Archive',
                    icon: 'archive' as const,
                    tone: 'danger' as const,
                    disabled: !canBulkArchive,
                    onClick: () => setBulkArchiveOpen(true),
                  },
                ]
              : []),
            ...(policy.allowUserAnonymization
              ? [
                  {
                    key: 'delete',
                    label: 'Delete',
                    icon: 'delete' as const,
                    tone: 'danger' as const,
                    disabled: !canBulkDelete,
                    onClick: () => setBulkDeleteOpen(true),
                  },
                ]
              : []),
          ]}
          leading={
            <SegmentedTabs<LifecycleTab>
              aria-label="User lifecycle"
              value={lifecycleTab}
              onChange={(next) => {
                setLifecycleTab(next);
                setSelectedIds(new Set());
                setActionsOpen(false);
              }}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'ACTIVE', label: 'Active', icon: UserCheck, count: tabCounts.ACTIVE },
                { value: 'ARCHIVED', label: 'Archived', icon: Archive, count: tabCounts.ARCHIVED },
              ]}
            />
          }
        />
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
                <th style={{ ...headerCellStyle, width: 40, padding: '10px 8px' }}>
                  <SettingsListCheckbox
                    checked={allSelectableSelected}
                    indeterminate={someSelectableSelected && !allSelectableSelected}
                    onChange={(v) => toggleSelectAll(v)}
                    aria-label="Select all users"
                  />
                </th>
                <th style={headerCellStyle}>Full name</th>
                <th style={headerCellStyle}>Email</th>
                <th style={headerCellStyle}>Role</th>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Source</th>
                <th style={headerCellStyle}>Directory</th>
                <th style={headerCellStyle}>Created</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((user) => {
                const archived = user.lifecycleStatus === 'ARCHIVED';
                const anonymized = user.lifecycleStatus === 'ANONYMIZED';
                const status = lifecycleStatusLabel(user);
                const rowDimmed = archived || anonymized;
                const isSelected = selectedIds.has(user.id);
                const actions = actionsFor(user);
                const canSelect = isSelectable(user, policy);
                const showRestore = archived && actions.restore;
                const showDeleteArchived =
                  archived && actions.anonymize && policy.allowUserAnonymization;
                const showArchive =
                  !archived && !anonymized && actions.archive && policy.allowUserArchiving;
                const showLifecycleIcon = showRestore || showDeleteArchived || showArchive;

                return (
                  <tr
                    key={user.id}
                    style={{
                      ...(rowDimmed ? { ...rowStyle, opacity: 0.72 } : rowStyle),
                      background: isSelected ? '#EFF6FF' : undefined,
                    }}
                  >
                    <td
                      style={{ ...cellStyle, width: 40, padding: '10px 8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SettingsListCheckbox
                        checked={isSelected}
                        disabled={!canSelect}
                        onChange={() => toggleSelect(user.id)}
                        aria-label={`Select ${displayFullName(user)}`}
                      />
                    </td>
                    <td style={cellStyle}>
                      {anonymized ? (
                        <div style={{ fontWeight: 500, color: '#111827' }}>{displayFullName(user)}</div>
                      ) : (
                        <Link
                          to={`/account/${user.id}`}
                          style={{ fontWeight: 500, color: '#111827', textDecoration: 'none' }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'underline';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'none';
                          }}
                        >
                          {displayFullName(user)}
                        </Link>
                      )}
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
                              : user.globalRole === 'CUSTOMER' ? 'Customer' : 'User'}
                        </span>
                        {!actions.edit && !anonymized ? (
                          <span title={actions.lockedReason || 'Locked'} style={{ display: 'inline-flex' }}>
                            <Lock size={12} color="#98A2B3" aria-hidden />
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ ...badgeStyle, background: status.bg, color: status.color }}>{status.text}</span>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ fontSize: 13, color: '#475467' }}>{userOriginLabel(user.origin)}</span>
                    </td>
                    <td style={cellStyle}>
                      <span style={{ fontSize: 13, color: '#475467' }}>Local</span>
                    </td>
                    <td style={cellStyle}>{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
                        {user.invitationAction && viewer.globalRole === 'SYSTEM_ADMIN' ? (
                          <ActionIconButton
                            icon={user.invitationAction === 'resend' ? Mail : user.invitationAction === 'renew' ? RefreshCw : Copy}
                            title={user.invitationAction === 'resend' ? 'Resend invitation' : user.invitationAction === 'renew' ? 'Create and copy new invitation link' : 'Copy invitation link'}
                            disabled={inviting !== null}
                            onClick={() => void handleInvitation(user)}
                          />
                        ) : null}
                        {!archived && !anonymized ? (
                          <ActionIconButton
                            icon={Edit}
                            onClick={() => setEditUser(user)}
                            title={actions.edit ? 'Edit user' : actions.lockedReason || 'Edit unavailable'}
                            disabled={!actions.edit}
                          />
                        ) : null}
                        {showRestore ? (
                          <ActionIconButton
                            icon={RotateCcw}
                            onClick={() => setRestoreUser(user)}
                            title="Restore user"
                          />
                        ) : null}
                        {showDeleteArchived ? (
                          <ActionIconButton
                            icon={Trash2}
                            onClick={() => handleAnonymizeClick(user)}
                            title="Delete user"
                            color="#F04438"
                          />
                        ) : null}
                        {showArchive ? (
                          <ActionIconButton
                            icon={Archive}
                            onClick={() => setArchiveUser(user)}
                            title="Archive user"
                            color="#F04438"
                          />
                        ) : null}
                        {!showLifecycleIcon ? (
                          <span
                            style={{ fontSize: 12, color: '#98A2B3' }}
                            title={actions.lockedReason || undefined}
                          >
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

      {addUserModalOpen && (
        <AddUserModal
          manualInvitations={viewer.manualInvitations}
          onClose={closeAddUserModal}
          creatableRoles={viewer.creatableRoles}
          onCreated={fetchUsers}
        />
      )}

      <EditUserModal
        isOpen={!!editUser}
        onClose={() => setEditUser(null)}
        onUpdated={() => {
          void fetchUsers();
          setEditUser(null);
        }}
        user={editUser}
        allowedActions={editUser ? actionsFor(editUser) : NO_ACTIONS}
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

      <ConfirmDeleteModal
        isOpen={bulkArchiveOpen}
        title="Archive users?"
        requireTypedConfirm={false}
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Archive <strong>{bulkArchiveCount}</strong> selected{' '}
            {bulkArchiveCount === 1 ? 'user' : 'users'}? They will not be able to sign in until restored. Their data and
            history remain in the system.
          </p>
        }
        itemLabel={`${bulkArchiveCount} user${bulkArchiveCount === 1 ? '' : 's'}`}
        confirmButtonLabel="Archive user"
        loading={bulkLoading}
        onCancel={() => setBulkArchiveOpen(false)}
        onConfirm={() => void handleBulkArchive()}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete user"
        message={
          <div style={{ marginTop: 12, color: '#344054' }}>
            <p style={{ margin: '0 0 12px' }}>
              Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
              {bulkDeleteCount === 1 ? 'user' : 'users'}? They will no longer be able to sign in. Activities, comments,
              wiki pages, and audit history attributed to these users will remain.
            </p>
            <p style={{ margin: 0 }}>This action cannot be undone.</p>
          </div>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of users to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete user"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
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
