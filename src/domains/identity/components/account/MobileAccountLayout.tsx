import { useState, type CSSProperties } from 'react';
import { ChevronLeft, Clock3, Globe2, KeyRound, LockKeyhole, Palette, Trash2, X } from 'lucide-react';
import AccountSidebar from './AccountSidebar';
import AccountInformationDisclosure from './AccountInformationDisclosure';
import PersonalAccessTokensSection from './PersonalAccessTokensSection';
import SettingsRow from './SettingsRow';
import SettingsSection from './SettingsSection';
import WorkspaceMembershipTable from './WorkspaceMembershipTable';
import type { AccountWorkspaceRow } from '../../types/account-workspaces';

type Props = {
  fullName: string;
  email: string;
  roleLabel: string;
  directoryLabel: string;
  memberSinceLabel: string;
  lastLoginLabel: string;
  statusLabel: string;
  userId: string;
  avatarFileId?: string | null;
  timezone: string;
  canDeleteAccount: boolean;
  workspaceRows: AccountWorkspaceRow[];
  onBack: () => void;
  onClose: () => void;
  onEditName?: () => void;
  onChangePhoto?: () => void;
  onChangePassword?: () => void;
  onEditTimezone?: () => void;
  onDeleteAccount?: () => void;
  /** NG-736 — admin viewing another user: hide PAT / password / photo edit */
  readonlyView?: boolean;
};

export default function MobileAccountLayout(props: Props) {
  const [tokensOpen, setTokensOpen] = useState(false);

  return (
    <div style={{ minHeight: '100%', paddingBottom: 32 }}>
      <header style={barStyle}>
        <button type="button" aria-label="Back" onClick={tokensOpen ? () => setTokensOpen(false) : props.onBack} style={iconButtonStyle}>
          <ChevronLeft size={22} />
        </button>
        <div style={{ flex: 1, fontSize: 16, fontWeight: 700, color: '#101828' }}>
          {tokensOpen ? 'Personal access tokens' : props.readonlyView ? 'User account' : 'Manage Account'}
        </div>
        <button type="button" aria-label="Close" onClick={props.onClose} style={iconButtonStyle}>
          <X size={20} />
        </button>
      </header>

      {tokensOpen ? (
        <div style={{ padding: 16 }}>
          <PersonalAccessTokensSection />
        </div>
      ) : (
        <>
          <AccountSidebar
            presentation="mobile"
            fullName={props.fullName}
            email={props.email}
            roleLabel={props.roleLabel}
            directoryLabel={props.directoryLabel}
            memberSinceLabel={props.memberSinceLabel}
            lastLoginLabel={props.lastLoginLabel}
            avatarSeedUserId={props.userId}
            avatarFileId={props.avatarFileId}
            onChangePhotoClick={props.readonlyView ? undefined : props.onChangePhoto}
            onEditName={props.readonlyView ? undefined : props.onEditName}
          />

          <SettingsSection title="Preferences">
            <SettingsRow
              icon={<Clock3 size={20} />}
              label="Timezone"
              value={props.timezone}
              onClick={props.readonlyView ? undefined : props.onEditTimezone}
              disabled={props.readonlyView}
              hideChevron={props.readonlyView}
            />
            <SettingsRow icon={<Globe2 size={20} />} label="Language" value="English (US) · Coming soon" disabled hideChevron />
            <SettingsRow icon={<Palette size={20} />} label="Theme" value="System · Coming soon" disabled hideChevron />
          </SettingsSection>

          {props.readonlyView ? null : (
            <SettingsSection title="Security & access">
              <SettingsRow icon={<LockKeyhole size={20} />} label="Change password" onClick={props.onChangePassword} />
              <SettingsRow
                icon={<KeyRound size={20} />}
                label="Personal access tokens"
                value="Manage API and MCP access"
                onClick={() => setTokensOpen(true)}
              />
            </SettingsSection>
          )}

          <SettingsSection title="Workspaces">
            <div style={{ padding: 16, overflowX: 'auto' }}>
              <WorkspaceMembershipTable rows={props.workspaceRows} showJoinedAt />
            </div>
          </SettingsSection>

          <AccountInformationDisclosure
            items={[
              { label: 'Status', value: props.statusLabel },
              { label: 'User ID', value: props.userId },
              { label: 'Member since', value: props.memberSinceLabel },
              { label: 'Last login', value: props.lastLoginLabel },
            ]}
          />

          {!props.readonlyView && props.canDeleteAccount ? (
            <div style={{ marginTop: 22 }}>
              <SettingsRow icon={<Trash2 size={20} />} label="Delete account" danger hideChevron onClick={props.onDeleteAccount} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

const barStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 56,
  padding: '4px 8px',
  background: '#FFFFFF',
  borderBottom: '1px solid #EAECF0',
  position: 'sticky',
  top: 0,
  zIndex: 2,
};

const iconButtonStyle: CSSProperties = {
  width: 44,
  height: 44,
  border: 0,
  borderRadius: 8,
  background: 'transparent',
  color: '#101828',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
