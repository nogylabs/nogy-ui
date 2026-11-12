import { useNavigate, useParams } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { refreshCurrentUserFromServer, IDENTITY_USER_UPDATED_EVENT } from '../../../shared/lib/auth';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { showToast } from '../../../shared/components/toast';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import AccountSidebar from '../components/account/AccountSidebar';
import ChangePasswordModal from '../components/account/ChangePasswordModal';
import DeleteAccountModal from '../components/account/DeleteAccountModal';
import MobileAccountLayout from '../components/account/MobileAccountLayout';
import ModalShell from '../components/account/ModalShell';
import WorkspaceMembershipTable from '../components/account/WorkspaceMembershipTable';
import PersonalAccessTokensSection from '../components/account/PersonalAccessTokensSection';
import type { AccountWorkspaceRow } from '../types/account-workspaces';
import { usePreferences } from '../../../shared/lib/usePreferences';
import { invalidateOrgAppearanceCache } from '../../../shared/theme/ThemeProvider';
import type { AppearanceMode } from '../../../shared/theme/loginTokens';

const LAYOUT_BREAKPOINT_PX = 1024;

const SHOW_JOINED_AT_COLUMN = true;

type UserProfile = {
  id: string;
  email: string;
  fullName?: string | null;
  timezone?: string | null;
  globalRole: string;
  emailVerified: boolean;
  directoryType: string;
  isAccountEnabled?: boolean;
  createdAt?: string;
  updatedAt?: string;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
  canDeleteAccount?: boolean;
};

type ModalKind = 'name' | 'timezone' | 'password' | 'avatar' | 'delete-account' | null;

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Australia/Sydney',
];

function CardShell({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        background: 'var(--ng-surface-panel, #fff)',
        borderRadius: 10,
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function formatMemberDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return '—';
  }
}

function globalRoleLabel(role: string): string {
  switch (role) {
    case 'SYSTEM_ADMIN':
      return 'System Administrator';
    case 'ADMIN':
      return 'Administrator';
    default:
      return 'User';
  }
}

function directoryBadgeLabel(directoryType: string): string {
  return directoryType === 'INTERNAL' ? 'Local directory' : 'External directory';
}

export default function ManageAccount() {
  const navigate = useNavigate();
  const { userId: routeUserId } = useParams<{ userId?: string }>();
  /** NG-736 — `/account/:userId` is readonly public view (even when id is self). */
  const readonlyView = Boolean(routeUserId);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspaceRows, setWorkspaceRows] = useState<AccountWorkspaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [narrow, setNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < LAYOUT_BREAKPOINT_PX : false,
  );
  const [modal, setModal] = useState<ModalKind>(null);
  const [saving, setSaving] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftTz, setDraftTz] = useState('UTC');
  const [draftAvatarFile, setDraftAvatarFile] = useState<File | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const isMobile = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  const fetchAccount = useCallback(async () => {
    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { Authorization: `Bearer ${token}` };

      if (routeUserId) {
        const res = await fetch(`${base}/api/system/users/${encodeURIComponent(routeUserId)}/account`, {
          headers,
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Failed to fetch user account');
        const data = await res.json();
        setProfile({
          id: data.id,
          email: data.email,
          fullName: data.fullName,
          timezone: data.timezone,
          globalRole: data.globalRole,
          emailVerified: data.emailVerified,
          directoryType: data.directoryType,
          isAccountEnabled: data.isAccountEnabled,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
          avatarFileId: data.avatarFileId,
          avatarUrl: data.avatarUrl,
          canDeleteAccount: false,
        });
        setWorkspaceRows(Array.isArray(data.workspaces) ? data.workspaces : []);
        return;
      }

      const [meRes, wsRes] = await Promise.all([
        fetch(`${base}/api/auth/me`, { headers, credentials: 'include' }),
        fetch(`${base}/api/auth/me/workspaces`, { headers, credentials: 'include' }),
      ]);
      if (!meRes.ok) throw new Error('Failed to fetch profile');
      const me = await meRes.json();
      setProfile(me);
      sessionStorage.setItem('currentUser', JSON.stringify(me));
      window.dispatchEvent(new Event(IDENTITY_USER_UPDATED_EVENT));
      if (wsRes.ok) {
        const wsData = await wsRes.json();
        setWorkspaceRows(Array.isArray(wsData.workspaces) ? wsData.workspaces : []);
      } else {
        setWorkspaceRows([]);
      }
    } catch (e) {
      console.error(e);
      setProfile(null);
      setWorkspaceRows([]);
    } finally {
      setLoading(false);
    }
  }, [routeUserId]);

  useEffect(() => {
    void fetchAccount();
  }, [fetchAccount]);

  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < LAYOUT_BREAKPOINT_PX);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!profile) return;
    setDraftName(profile.fullName || '');
    setDraftTz(profile.timezone || 'UTC');
  }, [profile, modal]);

  const openModal = (k: ModalKind) => {
    if (!profile) return;
    if (k === 'name') setDraftName(profile.fullName || '');
    if (k === 'timezone') setDraftTz(profile.timezone || 'UTC');
    if (k === 'avatar') setDraftAvatarFile(null);
    setModal(k);
  };

  const closeModal = () => {
    setModal(null);
    setDraftAvatarFile(null);
  };

  const saveName = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/auth/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ fullName: draftName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ variant: 'red', message: data?.message || data?.error || 'Could not save name' });
        return;
      }
      const next = await refreshCurrentUserFromServer();
      if (next && typeof next === 'object' && 'id' in next) {
        setProfile(next as UserProfile);
      }
      showToast({ variant: 'green', message: 'Name updated' });
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const saveTimezone = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/auth/me`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ timezone: draftTz }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast({ variant: 'red', message: data?.message || data?.error || 'Could not save timezone' });
        return;
      }
      const next = await refreshCurrentUserFromServer();
      if (next && typeof next === 'object' && 'id' in next) {
        setProfile(next as UserProfile);
      }
      showToast({ variant: 'green', message: 'Timezone updated' });
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async () => {
    if (!draftAvatarFile) {
      showToast({ variant: 'red', message: 'Choose an image first' });
      return;
    }
    setAvatarBusy(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const fd = new FormData();
      fd.append('file', draftAvatarFile);
      const res = await fetch(`${base}/api/auth/me/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast({ variant: 'red', message: err?.error || 'Upload failed' });
        return;
      }
      const next = await refreshCurrentUserFromServer();
      if (next && typeof next === 'object' && 'id' in next) {
        setProfile(next as UserProfile);
      }
      showToast({ variant: 'green', message: 'Profile photo updated' });
      closeModal();
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/auth/me/avatar`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      if (!res.ok) {
        showToast({ variant: 'red', message: 'Could not remove photo' });
        return;
      }
      const next = await refreshCurrentUserFromServer();
      if (next && typeof next === 'object' && 'id' in next) {
        setProfile(next as UserProfile);
      }
      showToast({ variant: 'green', message: 'Profile photo removed' });
      closeModal();
    } finally {
      setAvatarBusy(false);
    }
  };

  const pageStyle: CSSProperties = {
    padding: isMobile ? 0 : '24px 32px',
    height: '100%',
    overflow: 'auto',
    background: isMobile ? '#F9FAFB' : undefined,
  };

  if (loading) {
    return (
      <div style={{ ...pageStyle }}>
        <div style={{ color: '#667085', fontSize: 14 }}>Loading profile…</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={{ ...pageStyle }}>
        <div style={{ color: '#B42318', fontSize: 14 }}>Failed to load profile</div>
      </div>
    );
  }

  const displayName = profile.fullName?.trim() || profile.email.split('@')[0] || '—';
  const memberSince = formatMemberDate(profile.createdAt);
  const lastLogin = '—';

  const gridCols = narrow ? '1fr' : 'minmax(260px, 280px) 1fr';

  const nameModalFooter = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
      <ActionButton text="Cancel" color="gray" onClick={() => setModal(null)} enabled={!saving} />
      <ActionButton text="Save" color="black" enabled={!saving} onClick={() => void saveName()} />
    </div>
  );

  const tzModalFooter = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
      <ActionButton text="Cancel" color="gray" onClick={() => setModal(null)} enabled={!saving} />
      <ActionButton text="Save" color="black" enabled={!saving} onClick={() => void saveTimezone()} />
    </div>
  );

  const avatarModalFooter = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
      <ActionButton
        text="Remove photo"
        color="gray"
        enabled={!avatarBusy && Boolean(profile.avatarFileId)}
        onClick={() => void removeAvatar()}
      />
      <ActionButton text="Cancel" color="gray" onClick={closeModal} enabled={!avatarBusy} />
      <ActionButton text="Upload" color="black" enabled={!avatarBusy && !!draftAvatarFile} onClick={() => void uploadAvatar()} />
    </div>
  );

  const editorBodyStyle: CSSProperties = isMobile ? { padding: 16 } : {};
  const editors = (
    <>
      {modal === 'name' && (
        isMobile ? (
          <ResponsiveSheet open title="Full name" placement="bottom" onClose={() => setModal(null)} footer={nameModalFooter}>
            <div style={editorBodyStyle}>
              <label style={labelStyle} htmlFor="acct-fullname">Full name</label>
              <input id="acct-fullname" type="text" value={draftName} onChange={(e) => setDraftName(e.target.value)} style={inputStyle} autoFocus />
            </div>
          </ResponsiveSheet>
        ) : (
          <ModalShell title="Edit full name" onClose={() => setModal(null)} footer={nameModalFooter}>
            <label style={labelStyle} htmlFor="acct-fullname">Full name</label>
            <input id="acct-fullname" type="text" value={draftName} onChange={(e) => setDraftName(e.target.value)} style={inputStyle} autoFocus />
          </ModalShell>
        )
      )}
      {modal === 'timezone' && (
        isMobile ? (
          <ResponsiveSheet open title="Timezone" placement="bottom" onClose={() => setModal(null)} footer={tzModalFooter}>
            <div style={editorBodyStyle}>
              <label style={labelStyle} htmlFor="acct-tz">Timezone</label>
              <select id="acct-tz" value={draftTz} onChange={(e) => setDraftTz(e.target.value)} style={inputStyle}>
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
          </ResponsiveSheet>
        ) : (
          <ModalShell title="Timezone" onClose={() => setModal(null)} footer={tzModalFooter}>
            <label style={labelStyle} htmlFor="acct-tz">Timezone</label>
            <select id="acct-tz" value={draftTz} onChange={(e) => setDraftTz(e.target.value)} style={inputStyle}>
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </ModalShell>
        )
      )}
      {modal === 'password' && <ChangePasswordModal onClose={() => setModal(null)} />}
      {modal === 'delete-account' && <DeleteAccountModal onClose={() => setModal(null)} />}
      {modal === 'avatar' && (
        isMobile ? (
          <ResponsiveSheet open title="Profile photo" placement="bottom" onClose={closeModal} footer={avatarModalFooter}>
            <div style={editorBodyStyle}>
              <p style={{ marginTop: 0, color: '#344054', fontSize: 14 }}>
                Square images work best. JPEG, PNG, GIF, or WebP up to 5&nbsp;MB.
              </p>
              <input
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                style={{ marginTop: 8 }}
                onChange={(e) => setDraftAvatarFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </ResponsiveSheet>
        ) : (
          <ModalShell title="Profile photo" onClose={closeModal} footer={avatarModalFooter}>
            <p style={{ marginTop: 0, color: '#344054', fontSize: 14 }}>
              Square images work best. JPEG, PNG, GIF, or WebP up to 5&nbsp;MB.
            </p>
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              style={{ marginTop: 8 }}
              onChange={(e) => setDraftAvatarFile(e.target.files?.[0] ?? null)}
            />
          </ModalShell>
        )
      )}
    </>
  );

  if (isMobile) {
    return (
      <div style={pageStyle}>
        <MobileAccountLayout
          fullName={displayName}
          email={profile.email}
          roleLabel={globalRoleLabel(profile.globalRole)}
          directoryLabel={directoryBadgeLabel(profile.directoryType)}
          memberSinceLabel={memberSince}
          lastLoginLabel={lastLogin}
          statusLabel={profile.emailVerified ? 'Active' : 'Pending'}
          userId={profile.id}
          avatarFileId={profile.avatarFileId}
          timezone={profile.timezone || 'UTC'}
          canDeleteAccount={!readonlyView && Boolean(profile.canDeleteAccount)}
          workspaceRows={workspaceRows}
          readonlyView={readonlyView}
          onBack={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate(readonlyView ? '/settings/users' : '/home/search');
          }}
          onClose={() => navigate(readonlyView ? '/settings/users' : '/home/search')}
          onEditName={readonlyView ? undefined : () => openModal('name')}
          onChangePhoto={readonlyView ? undefined : () => openModal('avatar')}
          onChangePassword={readonlyView ? undefined : () => openModal('password')}
          onEditTimezone={readonlyView ? undefined : () => openModal('timezone')}
          onDeleteAccount={readonlyView ? undefined : () => setModal('delete-account')}
        />
        {readonlyView ? null : editors}
      </div>
    );
  }

  return (
    <div style={pageStyle}>
      <div style={{ padding: 0, maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 2 }}>
            {readonlyView ? 'User account' : 'Manage Account'}
          </div>
          <div style={{ fontSize: 13, color: '#667085' }}>
            {readonlyView
              ? 'Public profile and workspace membership (read-only).'
              : 'Identity, security, preferences, and workspace context.'}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: gridCols,
            gap: 18,
            alignItems: 'start',
          }}
        >
          <AccountSidebar
            fullName={displayName}
            email={profile.email}
            roleLabel={globalRoleLabel(profile.globalRole)}
            directoryLabel={directoryBadgeLabel(profile.directoryType)}
            memberSinceLabel={memberSince}
            lastLoginLabel={lastLogin}
            avatarSeedUserId={profile.id}
            avatarFileId={profile.avatarFileId}
            onChangePhotoClick={readonlyView ? undefined : () => openModal('avatar')}
          />

          <main style={{ display: 'grid', gap: 18 }}>
            <CardShell>
              <div style={sectionHeaderStyle}>Account settings</div>
              <div style={{ padding: 16 }}>
                <div style={sectionTitleStyle}>Identity</div>
                <div style={sectionSubtitleStyle}>
                  {readonlyView ? 'Display name and email' : 'Sign-in name, email, and password'}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: narrow
                      ? '1fr'
                      : readonlyView
                        ? 'repeat(2, minmax(0, 1fr))'
                        : 'repeat(3, minmax(0, 1fr))',
                    gap: 14,
                    marginTop: 4,
                  }}
                >
                  <IdentityCard
                    title="Full name"
                    hint="Legal and display name"
                    value={profile.fullName?.trim() || '—'}
                    onEdit={readonlyView ? undefined : () => openModal('name')}
                  />
                  <IdentityCard
                    title="Email address"
                    hint="Used to sign in and receive notifications"
                    value={profile.email}
                  />
                  {readonlyView ? null : (
                    <IdentityCard
                      title="Password"
                      hint="Keep your account secure"
                      value="••••••••••••"
                      valueIsMasked
                      action={
                        <ActionButton text="Change password" color="black" onClick={() => openModal('password')} />
                      }
                    />
                  )}
                </div>

                {!readonlyView && profile.canDeleteAccount ? (
                  <div
                    style={{
                      marginTop: 20,
                      paddingTop: 20,
                      borderTop: '1px solid #EAECF0',
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#111827', marginBottom: 4 }}>
                      Delete account
                    </div>
                    <p style={{ fontSize: 13, color: '#667085', margin: '0 0 12px', lineHeight: 1.45 }}>
                      Permanently remove your access. Your contributions and audit history stay in the workspace.
                    </p>
                    <ActionButton
                      text="Delete account"
                      color="danger"
                      onClick={() => setModal('delete-account')}
                    />
                  </div>
                ) : null}
              </div>
            </CardShell>

            {readonlyView ? null : <PersonalAccessTokensSection />}

            <CardShell style={{ padding: 16 }}>
              <div style={sectionTitleStyle}>Preferences</div>
              <div style={sectionSubtitleStyle}>Locale and appearance</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: narrow ? '1fr' : 'repeat(3, minmax(0, 1fr))',
                  gap: 14,
                  marginTop: 4,
                }}
              >
                <PreferenceCard
                  title="Timezone"
                  hint="Used for displaying dates and times"
                  value={profile.timezone || 'UTC'}
                  onEdit={readonlyView ? undefined : () => openModal('timezone')}
                />
                <PreferenceCard title="Language" hint="Coming soon" value="English (US)" disabled />
                <AppearancePreferenceCard readonly={Boolean(readonlyView)} />
              </div>
            </CardShell>

            <CardShell style={{ padding: 16 }}>
              <div style={sectionTitleStyle}>User information</div>
              <div style={sectionSubtitleStyle}>Read-only account metadata</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 14,
                  border: '1px solid #EAECF0',
                  borderRadius: 10,
                  padding: 16,
                  marginTop: 4,
                }}
              >
                <InfoCell label="Role" value={globalRoleLabel(profile.globalRole)} />
                <InfoCell
                  label="Status"
                  value={profile.emailVerified ? '● Active' : '● Pending'}
                  valueColor={profile.emailVerified ? '#079455' : '#B54708'}
                />
                <InfoCell label="Directory" value={profile.directoryType === 'INTERNAL' ? 'Local' : 'External'} />
                <InfoCell label="User ID" value={profile.id} small />
                <InfoCell label="Created" value={memberSince} />
              </div>
            </CardShell>

            <WorkspaceMembershipTable rows={workspaceRows} showJoinedAt={SHOW_JOINED_AT_COLUMN} />
          </main>
        </div>
      </div>
      {readonlyView ? null : editors}
    </div>
  );
}

function IdentityCard({
  title,
  hint,
  value,
  valueIsMasked,
  onEdit,
  action,
  footer,
}: {
  title: string;
  hint: string;
  value: string;
  valueIsMasked?: boolean;
  onEdit?: () => void;
  action?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div style={identityCardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontWeight: 700, color: '#111827', fontSize: 14 }}>{title}</div>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>{hint}</div>
        </div>
        {onEdit ? (
          <button type="button" onClick={onEdit} style={iconGhostBtnStyle} aria-label={`Edit ${title}`}>
            <Pencil size={18} color="#667085" />
          </button>
        ) : null}
      </div>
      {action ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
          <div style={{ fontWeight: 700, color: '#111827', letterSpacing: valueIsMasked ? 2 : undefined }}>{value}</div>
          {action}
        </div>
      ) : (
        <div style={{ marginTop: 18, fontWeight: 700, color: '#111827', letterSpacing: valueIsMasked ? 2 : undefined }}>
          {value}
        </div>
      )}
      {footer}
    </div>
  );
}

type AccountAppearanceChoice = 'FOLLOW_ORG' | 'CUSTOM';

const ACCOUNT_APPEARANCE_LABELS: Record<AccountAppearanceChoice, string> = {
  FOLLOW_ORG: 'Follow enterprise',
  CUSTOM: 'Custom',
};

function AppearancePreferenceCard({ readonly }: { readonly: boolean }) {
  const navigate = useNavigate();
  const { preferences, setNamespace } = usePreferences();
  const mode = ((preferences as any)?.appearance?.mode as AppearanceMode | undefined) || 'FOLLOW_ORG';
  const hasConfigure = Boolean((preferences as any)?.layout?.configure?.mode);

  // One-shot legacy migrate: personal layout saved under FOLLOW_ORG → CUSTOM.
  useEffect(() => {
    const cfg = (preferences as any)?.layout?.configure?.mode;
    const m = (preferences as any)?.appearance?.mode as AppearanceMode | undefined;
    if (cfg && (!m || m === 'FOLLOW_ORG')) {
      void setNamespace('appearance', { version: 1, mode: 'CUSTOM' }, { source: 'user' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only migrate
  }, []);

  const resolved: AccountAppearanceChoice = mode === 'CUSTOM' || hasConfigure ? 'CUSTOM' : 'FOLLOW_ORG';

  const onSelect = async (next: AccountAppearanceChoice) => {
    if (next === 'FOLLOW_ORG') {
      await setNamespace(
        'layout',
        {
          version: 1,
          sidebarCollapsed: (preferences as any)?.layout?.sidebarCollapsed ?? false,
        },
        { source: 'user' },
      );
      await setNamespace('appearance', { version: 1, mode: 'FOLLOW_ORG' }, { source: 'user' });
      invalidateOrgAppearanceCache();
      return;
    }
    await setNamespace('appearance', { version: 1, mode: 'CUSTOM' }, { source: 'user' });
  };

  return (
    <div style={identityCardStyle}>
      <div style={{ fontWeight: 700, color: '#111827', fontSize: 14 }}>Appearance</div>
      <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>
        Follow the organisation shell, or customise a personal layout
      </div>
      {readonly ? (
        <div style={{ marginTop: 18, fontWeight: 700, color: '#111827' }}>
          {ACCOUNT_APPEARANCE_LABELS[resolved]}
        </div>
      ) : (
        <>
          <select
            value={resolved}
            onChange={(e) => {
              void onSelect(e.target.value as AccountAppearanceChoice);
            }}
            style={{ marginTop: 14, width: '100%', minHeight: 40, borderRadius: 8, border: '1px solid #D0D5DD', padding: '8px 10px' }}
            aria-label="Appearance"
          >
            {(Object.keys(ACCOUNT_APPEARANCE_LABELS) as AccountAppearanceChoice[]).map((k) => (
              <option key={k} value={k}>
                {ACCOUNT_APPEARANCE_LABELS[k]}
              </option>
            ))}
          </select>
          <div style={{ marginTop: 12 }}>
            <ActionButton
              text="Customize"
              color="gray"
              enabled={resolved === 'CUSTOM'}
              onClick={() => navigate('/account/configure-layout')}
            />
          </div>
        </>
      )}
    </div>
  );
}

function PreferenceCard({
  title,
  hint,
  value,
  onEdit,
  disabled,
}: {
  title: string;
  hint: string;
  value: string;
  onEdit?: () => void;
  disabled?: boolean;
}) {
  return (
    <div style={{ ...identityCardStyle, opacity: disabled ? 0.75 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, color: '#111827', fontSize: 14 }}>{title}</div>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 6 }}>{hint}</div>
        </div>
        {!disabled && onEdit ? (
          <button type="button" onClick={onEdit} style={iconGhostBtnStyle} aria-label={`Edit ${title}`}>
            <Pencil size={18} color="#667085" />
          </button>
        ) : null}
      </div>
      <div style={{ marginTop: 18, fontWeight: 700, color: '#111827' }}>{value}</div>
    </div>
  );
}

function InfoCell({ label, value, valueColor, small }: { label: string; value: string; valueColor?: string; small?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 12, color: '#667085', marginBottom: 8 }}>{label}</div>
      <div style={{ fontWeight: 700, color: valueColor || '#111827', fontSize: small ? 12 : 14, wordBreak: 'break-word' }}>
        {value}
      </div>
    </div>
  );
}

const sectionHeaderStyle: CSSProperties = {
  padding: '14px 16px',
  borderBottom: '1px solid #EAECF0',
  fontWeight: 700,
  fontSize: 14,
  color: '#111827',
};

const sectionTitleStyle: CSSProperties = {
  fontSize: 14,
  fontWeight: 700,
  color: '#111827',
  marginBottom: 2,
};

const sectionSubtitleStyle: CSSProperties = {
  fontSize: 12,
  color: '#667085',
  marginBottom: 10,
};

const identityCardStyle: CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 10,
  padding: 16,
  minHeight: 112,
  background: 'var(--ng-surface-panel, #fff)',
};

const iconGhostBtnStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  padding: 4,
  flexShrink: 0,
};

const labelStyle: CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#344054', marginBottom: 6 };

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
};
