import { activityHref } from '../../routing/readable-path';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Plus, Settings as SettingsIcon, Users, Briefcase, Gauge, Package, User, LogOut, Folders, FolderPlus, FolderCog, ListChecks, Gamepad2, Rocket, LayoutPanelLeft, Clock3 } from 'lucide-react';
import JoinChallengeByCodeModal from '../../../domains/challenge/components/attendee/JoinChallengeByCodeModal';
import { useParams } from 'react-router-dom';
import { useWorkspaceRouteIds } from '../../routing/workspace-route';
import CreateWorkspaceModal from '../../../domains/workspaces/components/CreateWorkspaceModal';
import CreateActivityModal from '../../../domains/activities/components/CreateActivityModal';
import { logout, getCurrentUser, IDENTITY_USER_UPDATED_EVENT } from '../../lib/auth';
import { resolveUserAvatarSrc } from '../../avatar/resolveUserAvatarSrc';
import { useMeAvatarObjectUrl } from '../../avatar/useMeAvatarObjectUrl';
import { dicebearIdenticonUrl } from '../../avatar/dicebearIdenticonUrl';
import ActionButton from '../ActionButton';
import GlobalSearchQuickFind from '../../../domains/search/components/GlobalSearchQuickFind';
import { showToast } from '../toast';
import {
  fetchWorkspaceCreationPolicy,
  type WorkspaceCreationPolicy,
} from '../../lib/workspaceCreationPolicy';

export default function Topbar({
  sidebarCollapsed,
  onLaunchOnboarding,
  onOpenOnboardingTasks,
}: {
  sidebarCollapsed: boolean;
  onLaunchOnboarding?: () => void;
  onOpenOnboardingTasks?: () => void;
}) {
  const [, setIdentityTick] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createWorkspaceModalOpen, setCreateWorkspaceModalOpen] = useState(false);
  const [creationPolicy, setCreationPolicy] = useState<WorkspaceCreationPolicy | null>(null);
  const [createActivityModalOpen, setCreateActivityModalOpen] = useState(false);
  const [joinChallengeModalOpen, setJoinChallengeModalOpen] = useState(false);
  const { id: legacyWorkspaceId } = useParams<{ workspaceId?: string; id?: string }>();
  const { workspaceId } = useWorkspaceRouteIds();
  const workspaceIdResolved = workspaceId || legacyWorkspaceId;
  
  useEffect(() => {
    const bump = () => setIdentityTick((n) => n + 1);
    window.addEventListener(IDENTITY_USER_UPDATED_EVENT, bump);
    return () => window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, bump);
  }, []);

  useEffect(() => {
    void fetchWorkspaceCreationPolicy().then(setCreationPolicy);
  }, []);

  // Get current user to check admin status
  const currentUser = getCurrentUser();
  const avatarBlob = useMeAvatarObjectUrl(currentUser?.avatarFileId);
  const topbarAvatarSrc = currentUser?.id
    ? resolveUserAvatarSrc(
        { userId: currentUser.id, avatarFileId: currentUser.avatarFileId ?? null },
        avatarBlob,
      )
    : dicebearIdenticonUrl('anonymous');
  const isSystemAdmin = currentUser?.globalRole === 'SYSTEM_ADMIN';
  const isAdmin = currentUser?.globalRole === 'ADMIN';
  const isAdminOrSystemAdmin = isSystemAdmin || isAdmin;

  const userCanCreateWorkspace = Boolean(creationPolicy?.canCreate);
  const manageWorkspacesPath = isAdminOrSystemAdmin ? '/settings/workspaces' : '/home/workspaces';

  const toggleSettingsMenu = () => {
    setProfileOpen(false);
    setSettingsOpen((open) => !open);
  };

  const toggleProfileMenu = () => {
    setSettingsOpen(false);
    setProfileOpen((open) => !open);
  };

  const closeMenus = () => {
    setSettingsOpen(false);
    setProfileOpen(false);
  };

  const menuLinkStyle: React.CSSProperties = {
    ...menuItem,
    textDecoration: 'none',
  };

  const handleLogout = () => {
    logout();
  };

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        padding: '0 16px',
        background: 'var(--ng-shell-header, var(--ng-surface-chrome, #f6f7f9))',
        borderBottom: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
        color: 'var(--ng-shell-header-fg, var(--ng-shell-muted, #667085))',
      }}
    >
      {/* Right side: Create + Search + Settings + Avatar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ActionButton
          text="Create"
          icon={Plus}
          color="black"
          enabled
          onClick={() => setCreateActivityModalOpen(true)}
        />

        <GlobalSearchQuickFind />

        <div style={{ position: 'relative' }}>
          <button type="button" onClick={toggleSettingsMenu} style={iconBtnStyle} aria-expanded={settingsOpen}>
            <SettingsIcon size={20} />
          </button>
          {settingsOpen && (
            <div style={dropdownStyle} onMouseLeave={() => setSettingsOpen(false)}>
              <div
                style={userCanCreateWorkspace ? menuItem : menuItemDisabled}
                onClick={() => {
                  if (!userCanCreateWorkspace) return;
                  setSettingsOpen(false);
                  setProfileOpen(false);
                  setCreateWorkspaceModalOpen(true);
                }}
                title={
                  userCanCreateWorkspace
                    ? undefined
                    : 'Workspace creation is disabled for users in System Settings'
                }
              >
                <FolderPlus size={16} /> Create workspace
              </div>
              <NavLink to={manageWorkspacesPath} style={menuLinkStyle} onClick={closeMenus}>
                <Folders size={16} /> Manage workspaces
              </NavLink>
              {isAdminOrSystemAdmin ? (
                <NavLink to="/settings/workspace-settings" style={menuLinkStyle} onClick={closeMenus}>
                  <FolderCog size={16} /> Workspace settings
                </NavLink>
              ) : null}

              {isAdminOrSystemAdmin && (
                <>
                  <div style={{ ...menuDivider }} />
                  <NavLink to="/settings/global" style={menuLinkStyle} onClick={closeMenus}>
                    <Gauge size={16} /> Global Settings
                  </NavLink>
                  <NavLink to="/settings/users" style={menuLinkStyle} onClick={closeMenus}>
                    <Users size={16} /> Manage users
                  </NavLink>
                  <NavLink to="/settings/apps" style={menuLinkStyle} onClick={closeMenus}>
                    <Package size={16} /> Manage apps
                  </NavLink>
                </>
              )}
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div style={{ position: 'relative' }}>
          <img
            src={topbarAvatarSrc}
            alt="avatar"
            width={32}
            height={32}
            style={{ borderRadius: '50%', cursor: 'pointer' }}
            onClick={toggleProfileMenu}
          />
          {profileOpen && (
            <div style={dropdownStyle} onMouseLeave={() => setProfileOpen(false)}>
              <NavLink to="/home/my-work" style={menuLinkStyle} onClick={closeMenus}>
                <Briefcase size={16} /> My Work
              </NavLink>
              <NavLink to="/account" style={menuLinkStyle} onClick={closeMenus}>
                <User size={16} /> Manage Account
              </NavLink>
              <NavLink to="/account/time" style={menuLinkStyle} onClick={closeMenus}>
                <Clock3 size={16} /> My Time
              </NavLink>
              <div
                style={menuItem}
                onClick={() => {
                  setProfileOpen(false);
                  setSettingsOpen(false);
                  setJoinChallengeModalOpen(true);
                }}
              >
                <Gamepad2 size={16} /> Challenges
              </div>
              <div style={menuDivider} />
              {onLaunchOnboarding ? (
                <div
                  style={menuItem}
                  onClick={() => {
                    setProfileOpen(false);
                    onLaunchOnboarding();
                  }}
                >
                  <Rocket size={16} /> Launch Onboarding
                </div>
              ) : null}
              {onOpenOnboardingTasks ? (
                <div
                  style={menuItem}
                  onClick={() => {
                    setProfileOpen(false);
                    onOpenOnboardingTasks();
                  }}
                >
                  <ListChecks size={16} /> Onboarding tasks
                </div>
              ) : null}
              <NavLink to="/account/configure-layout" style={menuLinkStyle} onClick={closeMenus}>
                <LayoutPanelLeft size={16} /> Configure layout
              </NavLink>
              <div style={menuDivider} />
              <div style={menuItem} onClick={handleLogout}>
                <LogOut size={16} /> Log out
              </div>
            </div>
          )}
        </div>
      </div>

      <CreateWorkspaceModal
        isOpen={createWorkspaceModalOpen}
        onClose={() => setCreateWorkspaceModalOpen(false)}
        creationPolicy={creationPolicy}
        onCreated={() => {
          setCreateWorkspaceModalOpen(false);
        }}
      />

      <JoinChallengeByCodeModal
        isOpen={joinChallengeModalOpen}
        onClose={() => setJoinChallengeModalOpen(false)}
      />

      <CreateActivityModal
        open={createActivityModalOpen}
        onClose={() => setCreateActivityModalOpen(false)}
        onSuccess={(payload) => {
          setCreateActivityModalOpen(false);
          const ws = workspaceIdResolved || payload.workspaceId;
          showToast({
            variant: 'green',
            durationMs: 120000,
            icon: payload.activityTypeIcon ? { name: payload.activityTypeIcon } : { name: 'CircleCheck' },
            title: payload.key,
            message: payload.summary,
            reporter: payload.reporter,
            navigateTo: activityHref(payload.workspaceId, payload.activityId, payload.canonicalPath),
          });
        }}
        defaultWorkspaceId={workspaceIdResolved}
      />
    </header>
  );
}

const iconBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 8,
  borderRadius: 8,
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  color: 'var(--ng-shell-header-fg, var(--ng-shell-muted, #667085))',
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  right: 0,
  top: 44,
  background: 'var(--ng-shell-search-bg, var(--ng-surface-panel, #fff))',
  border: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
  borderRadius: 8,
  padding: 8,
  minWidth: 220,
  boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
  zIndex: 1000,
};

const menuItem: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 12px',
  fontSize: 14,
  color: 'var(--ng-fg, #344054)',
  cursor: 'pointer',
  borderRadius: 6,
  transition: 'background 0.15s',
};

const menuItemDisabled: React.CSSProperties = {
  ...menuItem,
  color: '#98A2B3',
  cursor: 'not-allowed',
  opacity: 0.65,
};

const menuDivider: React.CSSProperties = {
  height: 1,
  background: '#EAECF0',
  margin: '4px 0',
};


