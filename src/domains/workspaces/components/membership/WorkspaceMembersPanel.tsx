import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Trash2, Users } from 'lucide-react';
import UserSelector, { type UserSelectorOption } from '../../../../shared/components/UserSelector';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import ConfirmActionModal from '../../../../shared/components/ConfirmActionModal';
import TransferOwnershipModal from './TransferOwnershipModal';
import UserFaceAvatar from '../../../../shared/avatar/UserFaceAvatar';
import { showNotice } from '../../../../shared/components/notice';

type WorkspaceMembershipRole = 'GUEST' | 'MEMBER' | 'MANAGER';

type MemberRow = {
  userId: string;
  email: string | null;
  fullName: string | null;
  role: WorkspaceMembershipRole;
  createdAt: string;
  avatarFileId?: string | null;
  lifecycleStatus?: string | null;
};

type MembersResponse = {
  owner: {
    userId: string;
    email: string | null;
    fullName: string | null;
    avatarFileId?: string | null;
    lifecycleStatus?: string | null;
  };
  managers: MemberRow[];
  members: MemberRow[];
  guests: { everyone: boolean; named: MemberRow[] };
  visibility?: 'OPEN' | 'PRIVATE';
  meta?: {
    canManageMembers?: boolean;
    canTransferOwnership?: boolean;
    childWorkspaceCount?: number;
  };
};

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  const h: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

function MemberAvatar({
  userId,
  avatarFileId,
  fullName,
  lifecycleStatus,
  size,
}: {
  userId: string;
  avatarFileId?: string | null;
  fullName?: string | null;
  lifecycleStatus?: string | null;
  size: number;
}) {
  return (
    <UserFaceAvatar
      userId={userId}
      avatarFileId={avatarFileId}
      fullName={fullName}
      lifecycleStatus={lifecycleStatus}
      size={size}
    />
  );
}

function roleLabel(r: WorkspaceMembershipRole): string {
  if (r === 'GUEST') return 'guest';
  if (r === 'MANAGER') return 'manager';
  return 'member';
}

export default function WorkspaceMembersPanel({
  workspaceId,
  lifecycleStatus,
  readOnly = false,
  /** When parent saves visibility (OPEN/PRIVATE), this changes — refetch so Guests / everyone updates without full page reload. */
  workspaceVisibility,
}: {
  workspaceId: string;
  lifecycleStatus?: string;
  /** When true, hide add/remove/role edits (e.g. viewer without Configure workspace). */
  readOnly?: boolean;
  workspaceVisibility?: string | null;
}) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const [data, setData] = useState<MembersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);
  const [addRole, setAddRole] = useState<WorkspaceMembershipRole>('MEMBER');
  const [addSelectedIds, setAddSelectedIds] = useState<string[]>([]);
  const [addBusy, setAddBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [removeMemberTarget, setRemoveMemberTarget] = useState<MemberRow | null>(null);
  const [removeImpact, setRemoveImpact] = useState<{ assigned: number; reported: number } | null>(null);
  const [removeImpactLoading, setRemoveImpactLoading] = useState(false);
  const [removeSubmitting, setRemoveSubmitting] = useState(false);
  const [removeAlsoFromChildren, setRemoveAlsoFromChildren] = useState(false);
  const [addFanOutOpen, setAddFanOutOpen] = useState(false);
  const [addAlsoToChildren, setAddAlsoToChildren] = useState(false);
  const [addFanOutRole, setAddFanOutRole] = useState<WorkspaceMembershipRole>('MEMBER');

  const archived = lifecycleStatus === 'ARCHIVED';

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/members`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErr(typeof j?.message === 'string' ? j.message : 'Failed to load members');
        setData(null);
        return;
      }
      const j = await res.json();
      const guests = j?.guests && typeof j.guests === 'object' ? j.guests : { everyone: false, named: [] };
      setData({
        ...j,
        guests: {
          everyone: Boolean(guests.everyone),
          named: Array.isArray(guests.named) ? guests.named : [],
        },
      } as MembersResponse);
    } catch {
      setErr('Network error');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [base, workspaceId]);

  useEffect(() => {
    void load();
  }, [load, workspaceVisibility]);

  const loadDirectory = useCallback(async () => {
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/directory-search?take=50`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (!res.ok) return;
      const j = await res.json();
      const items: UserSelectorOption[] = (Array.isArray(j?.items) ? j.items : []).map(
        (u: { id: string; email: string; fullName: string | null; avatarFileId?: string | null }) => ({
          id: u.id,
          email: u.email,
          fullName: u.fullName ?? undefined,
          avatarFileId: u.avatarFileId ?? null,
        }),
      );
      setDirectoryUsers(items);
    } catch {
      /* ignore */
    }
  }, [base, workspaceId]);

  const canManage = Boolean(data?.meta?.canManageMembers) && !readOnly;
  const canTransfer = Boolean(data?.meta?.canTransferOwnership) && !readOnly;

  useEffect(() => {
    if (!canManage || archived) return;
    void loadDirectory();
  }, [archived, canManage, data, loadDirectory]);

  const patchRole = async (userId: string, role: WorkspaceMembershipRole) => {
    setActionBusy(userId);
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/${userId}`, {
        method: 'PATCH',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: typeof j?.message === 'string' ? j.message : 'Update failed' });
        return;
      }
      await load();
    } finally {
      setActionBusy(null);
    }
  };

  const closeRemoveMemberModal = () => {
    if (removeSubmitting) return;
    setRemoveMemberTarget(null);
    setRemoveImpact(null);
    setRemoveImpactLoading(false);
    setRemoveAlsoFromChildren(false);
  };

  const openRemoveMemberModal = (m: MemberRow) => {
    setRemoveMemberTarget(m);
    setRemoveAlsoFromChildren(false);
    setRemoveImpact(null);
    setRemoveImpactLoading(true);
    void (async () => {
      try {
        const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/${m.userId}/removal-impact`, {
          headers: authHeaders(),
          credentials: 'include',
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) {
          setRemoveImpact({ assigned: 0, reported: 0 });
          return;
        }
        setRemoveImpact({
          assigned: typeof j.assignedActivityCount === 'number' ? j.assignedActivityCount : 0,
          reported: typeof j.reportedActivityCount === 'number' ? j.reportedActivityCount : 0,
        });
      } catch {
        setRemoveImpact({ assigned: 0, reported: 0 });
      } finally {
        setRemoveImpactLoading(false);
      }
    })();
  };

  const confirmRemoveMember = async () => {
    if (!removeMemberTarget) return;
    const userId = removeMemberTarget.userId;
    setRemoveSubmitting(true);
    setActionBusy(userId);
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/${userId}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ alsoRemoveFromChildren: removeAlsoFromChildren }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: typeof j?.message === 'string' ? j.message : 'Remove failed' });
        return;
      }
      closeRemoveMemberModal();
      await load();
      await loadDirectory();
    } finally {
      setRemoveSubmitting(false);
      setActionBusy(null);
    }
  };

  const runBatchAdd = async (opts: { role: WorkspaceMembershipRole; alsoAddToChildren: boolean }) => {
    if (addSelectedIds.length === 0) return;
    setAddBusy(true);
    try {
      const res = await fetch(`${base}/api/workspaces/${workspaceId}/members/batch`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          userIds: addSelectedIds,
          role: opts.role,
          alsoAddToChildren: opts.alsoAddToChildren,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice({ variant: 'warning', message: typeof j?.message === 'string' ? j.message : 'Add failed' });
        return;
      }
      setAddSelectedIds([]);
      setAddFanOutOpen(false);
      setAddAlsoToChildren(false);
      await load();
      await loadDirectory();
    } finally {
      setAddBusy(false);
    }
  };

  const batchAdd = async () => {
    if (addSelectedIds.length === 0) return;
    const childCount = data?.meta?.childWorkspaceCount ?? 0;
    if (childCount > 0) {
      setAddFanOutRole(addRole);
      setAddAlsoToChildren(false);
      setAddFanOutOpen(true);
      return;
    }
    await runBatchAdd({ role: addRole, alsoAddToChildren: false });
  };

  if (loading) {
    return <div style={{ padding: 24, color: '#667085' }}>Loading members…</div>;
  }
  if (err) {
    return <div style={{ padding: 24, color: '#B42318' }}>{err}</div>;
  }
  if (!data) return null;

  const guests = data.guests ?? { everyone: false, named: [] };
  const childWorkspaceCount = data.meta?.childWorkspaceCount ?? 0;

  const renderRow = (m: MemberRow) => (
    <li
      key={m.userId}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: 10,
        border: '1px solid #EAECF0',
        borderRadius: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        <MemberAvatar
          userId={m.userId}
          avatarFileId={m.avatarFileId}
          fullName={m.fullName}
          lifecycleStatus={m.lifecycleStatus}
          size={36}
        />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{m.fullName || m.email || '—'}</div>
          {m.email ? <div style={{ fontSize: 12, color: '#667085' }}>{m.email}</div> : null}
        </div>
      </div>
      {canManage && !archived ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <select
            value={m.role}
            disabled={actionBusy === m.userId}
            onChange={(e) => void patchRole(m.userId, e.target.value as WorkspaceMembershipRole)}
            style={selectCompact}
          >
            <option value="GUEST">Guest</option>
            <option value="MEMBER">Member</option>
            <option value="MANAGER">Manager</option>
          </select>
          <ActionIconButton
            icon={Trash2}
            title="Remove from workspace"
            color="#B42318"
            onClick={() => openRemoveMemberModal(m)}
            disabled={Boolean(actionBusy) || removeMemberTarget !== null}
          />
        </div>
      ) : null}
    </li>
  );

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Users size={22} color="#344054" />
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#111827' }}>Members</h3>
      </div>

      <TransferOwnershipModal
        open={transferModalOpen}
        workspaceId={workspaceId}
        onClose={() => setTransferModalOpen(false)}
        onTransferred={() => {
          void load();
          void loadDirectory();
        }}
      />

      <ConfirmActionModal
        open={Boolean(removeMemberTarget)}
        title="Remove from workspace"
        message={
          removeMemberTarget ? (
            <p style={{ margin: 0 }}>
              Remove <strong>{removeMemberTarget.fullName || removeMemberTarget.email}</strong> from this workspace as{' '}
              <strong>{roleLabel(removeMemberTarget.role)}</strong>?
            </p>
          ) : null
        }
        subtitle="This only removes their workspace role. It does not delete their user account. They can be added again later if allowed."
        warningBullets={
          removeImpactLoading
            ? ['Loading activity impact…']
            : removeImpact
              ? [
                  `${removeImpact.assigned} assigned activit${removeImpact.assigned === 1 ? 'y' : 'ies'}`,
                  `${removeImpact.reported} reported activit${removeImpact.reported === 1 ? 'y' : 'ies'}`,
                ]
              : []
        }
        extraContent={
          childWorkspaceCount > 0 ? (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#344054', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={removeAlsoFromChildren}
                disabled={removeSubmitting}
                onChange={(e) => setRemoveAlsoFromChildren(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>
                Also remove from all <strong>{childWorkspaceCount}</strong> sub-workspace
                {childWorkspaceCount === 1 ? '' : 's'}
              </span>
            </label>
          ) : null
        }
        confirmLabel="Remove from workspace"
        loading={removeSubmitting}
        onCancel={closeRemoveMemberModal}
        onConfirm={() => void confirmRemoveMember()}
      />

      {addFanOutOpen ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1100,
          }}
          onClick={() => !addBusy && setAddFanOutOpen(false)}
        >
          <div
            style={{
              background: 'var(--ng-surface-panel, #fff)',
              borderRadius: 12,
              padding: 20,
              width: 'min(440px, 92vw)',
              boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 600, color: '#111827' }}>Add to workspace</h3>
            <p style={{ margin: '0 0 14px', fontSize: 14, color: '#344054', lineHeight: 1.5 }}>
              This workspace has <strong>{childWorkspaceCount}</strong> sub-workspace
              {childWorkspaceCount === 1 ? '' : 's'}. Choose whether to add the selected user
              {addSelectedIds.length === 1 ? '' : 's'} there as well.
            </p>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: '#344054', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={addAlsoToChildren}
                disabled={addBusy}
                onChange={(e) => setAddAlsoToChildren(e.target.checked)}
                style={{ marginTop: 2 }}
              />
              <span>Also add with the same role across all sub-workspaces</span>
            </label>
            {addAlsoToChildren ? (
              <div style={{ marginTop: 14 }}>
                <label style={miniLabel}>Role for parent and sub-workspaces</label>
                <select
                  value={addFanOutRole}
                  onChange={(e) => setAddFanOutRole(e.target.value as WorkspaceMembershipRole)}
                  style={selectWide}
                  disabled={addBusy}
                >
                  <option value="GUEST">Guest</option>
                  <option value="MEMBER">Member</option>
                  <option value="MANAGER">Manager</option>
                </select>
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <ActionButton text="Cancel" color="gray" enabled={!addBusy} onClick={() => setAddFanOutOpen(false)} />
              <ActionButton
                text={addBusy ? 'Adding…' : 'Confirm'}
                color="black"
                enabled={!addBusy}
                onClick={() =>
                  void runBatchAdd({
                    role: addAlsoToChildren ? addFanOutRole : addRole,
                    alsoAddToChildren: addAlsoToChildren,
                  })
                }
              />
            </div>
          </div>
        </div>
      ) : null}

      {archived ? (
        <div style={{ padding: 12, background: '#FEF3C7', borderRadius: 8, fontSize: 14, color: '#92400E' }}>
          This workspace is archived. Membership changes are disabled.
        </div>
      ) : null}

      {canManage && !archived ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 10 }}>
          <div>
            <label style={miniLabel}>Role</label>
            <select
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as WorkspaceMembershipRole)}
              style={selectWide}
              disabled={addBusy}
            >
              <option value="GUEST">Guest</option>
              <option value="MEMBER">Member</option>
              <option value="MANAGER">Manager</option>
            </select>
          </div>
          <div style={{ flex: '1 1 260px', minWidth: 220 }}>
            <UserSelector
              users={directoryUsers}
              value={addSelectedIds}
              onChange={(v) => setAddSelectedIds(Array.isArray(v) ? v : [])}
              placeholder="Search or select users…"
              disabled={addBusy}
              multiple
              maxResults={20}
            />
          </div>
          <ActionButton
            text={addBusy ? 'Adding…' : 'Add'}
            color="black"
            enabled={!addBusy && addSelectedIds.length > 0}
            onClick={() => void batchAdd()}
          />
        </div>
      ) : null}

      <section>
        <h4 style={sectionHeading}>Owner</h4>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: 12,
            border: '1px solid #EAECF0',
            borderRadius: 8,
            background: '#F9FAFB',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 200px' }}>
            <MemberAvatar
              userId={data.owner.userId}
              avatarFileId={data.owner.avatarFileId}
              fullName={data.owner.fullName}
              lifecycleStatus={data.owner.lifecycleStatus}
              size={40}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{data.owner.fullName || data.owner.email}</div>
              <div style={{ fontSize: 13, color: '#667085' }}>{data.owner.email}</div>
            </div>
          </div>
          {canTransfer && !archived ? (
            <ActionButton text="Transfer ownership" color="black" onClick={() => setTransferModalOpen(true)} />
          ) : null}
        </div>
      </section>

      <section>
        <h4 style={sectionHeading}>Managers</h4>
        {data.managers.length === 0 ? (
          <div style={{ fontSize: 13, color: '#98A2B3' }}>No explicit managers yet.</div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {data.managers.map((m) => renderRow(m))}
          </ul>
        )}
      </section>

      <section>
        <h4 style={sectionHeading}>Members</h4>
        {data.members.length === 0 ? (
          <div style={{ fontSize: 13, color: '#98A2B3' }}>No members yet.</div>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {data.members.map((m) => renderRow(m))}
          </ul>
        )}
      </section>

      <section>
        <h4 style={sectionHeading}>Guests</h4>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          {guests.everyone ? (
            <li
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: 10,
                border: '1px solid #EAECF0',
                borderRadius: 8,
                background: '#FAFAFA',
              }}
            >
              <Users size={36} color="#98A2B3" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: '#344054' }}>Everyone</div>
                <div style={{ fontSize: 12, color: '#98A2B3' }}>Authenticated users</div>
              </div>
            </li>
          ) : null}
          {guests.named.length === 0 && !guests.everyone ? (
            <div style={{ fontSize: 13, color: '#98A2B3' }}>No named guests. Set visibility to Open to include everyone signed in.</div>
          ) : null}
          {guests.named.map((m) => renderRow(m))}
        </ul>
      </section>
    </div>
  );
}

const sectionHeading: CSSProperties = { margin: '0 0 8px', fontSize: 14, fontWeight: 600, color: '#344054' };
const miniLabel: CSSProperties = { display: 'block', fontSize: 12, fontWeight: 500, color: '#667085', marginBottom: 4 };
const selectWide: CSSProperties = {
  width: '100%',
  maxWidth: 200,
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #EAECF0',
  fontSize: 14,
  background: 'var(--ng-surface-panel, #fff)',
};
const selectCompact: CSSProperties = {
  padding: '6px 8px',
  borderRadius: 6,
  border: '1px solid #EAECF0',
  fontSize: 13,
  background: 'var(--ng-surface-panel, #fff)',
};
