import { useState, type CSSProperties } from 'react';
import { ChevronLeft, Clock3, Globe2, KeyRound, LockKeyhole, Palette, Trash2, X } from 'lucide-react';
import AccountSidebar from './AccountSidebar';
import AccountInformationDisclosure from './AccountInformationDisclosure';
import PersonalAccessTokensSection from './PersonalAccessTokensSection';
import SettingsRow from './SettingsRow';
import SettingsSection from './SettingsSection';
import WorkspaceMembershipTable from './WorkspaceMembershipTable';
import type { AccountWorkspaceRow } from '../../types/account-workspaces';
import { usePreferences } from '../../../../shared/lib/usePreferences';
import type { AppearanceMode } from '../../../../shared/theme/loginTokens';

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

const APPEARANCE_LABELS: Record<AppearanceMode, string> = {
  FOLLOW_ORG: 'Follow organisation',
  LIGHT: 'Light',
  DARK: 'Dark',
  MATCH_DEVICE: 'Match device',
};

export default function MobileAccountLayout(props: Props) {
  const [tokensOpen, setTokensOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const { preferences, setNamespace } = usePreferences();
  const mode = ((preferences as any)?.appearance?.mode as AppearanceMode | undefined) || 'FOLLOW_ORG';

  if (appearanceOpen && !props.readonlyView) {
    return (
      <div style={{ minHeight: '100%', paddingBottom: 32, background: 'var(--ng-surface-canvas, #f6f7f9)', color: 'var(--ng-fg, #111827)' }}>
        <header style={barStyle}>
          <button type="button" aria-label="Back" onClick={() => setAppearanceOpen(false)} style={iconButtonStyle}>
            <ChevronLeft size={22} />
          </button>
          <div style={{ flex: 1, fontSize: 16, fontWeight: 700 }}>Appearance</div>
          <button type="button" aria-label="Close" onClick={props.onClose} style={iconButtonStyle}>
            <X size={20} />
          </button>
        </header>
        <div style={{ padding: 16, display: 'grid', gap: 8 }}>
          <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--ng-fg-muted, #667085)' }}>
            Personal theme preference (same options as desktop)
          </p>
          {(Object.keys(APPEARANCE_LABELS) as AppearanceMode[]).map((key) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  void setNamespace('appearance', { version: 1, mode: key }, { source: 'user' });
                  setAppearanceOpen(false);
                }}
                style={{
                  ...choiceStyle,
                  borderColor: active ? 'var(--ng-focus, #98a2b3)' : 'var(--ng-border, #EAECF0)',
                  background: active ? 'var(--ng-selected, #F2F4F7)' : 'var(--ng-surface-panel, #fff)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {APPEARANCE_LABELS[key]}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100%', paddingBottom: 32, background: 'var(--ng-surface-canvas, #f6f7f9)', color: 'var(--ng-fg, #111827)' }}>
      <header style={barStyle}>
        <button type="button" aria-label="Back" onClick={tokensOpen ? () => setTokensOpen(false) : props.onBack} style={iconButtonStyle}>
          <ChevronLeft size={22} />
        </button>
        <div style={{ flex: 1, fontSize: 16, fontWeight: 700 }}>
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
            <SettingsRow
              icon={<Palette size={20} />}
              label="Appearance"
              value={APPEARANCE_LABELS[mode]}
              onClick={props.readonlyView ? undefined : () => setAppearanceOpen(true)}
              disabled={props.readonlyView}
              hideChevron={props.readonlyView}
            />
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
  background: 'var(--ng-shell-header, var(--ng-surface-chrome, #fff))',
  borderBottom: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
  color: 'var(--ng-shell-header-fg, var(--ng-fg, #101828))',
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
  color: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const choiceStyle: CSSProperties = {
  width: '100%',
  minHeight: 48,
  borderRadius: 10,
  border: '1px solid',
  padding: '12px 14px',
  textAlign: 'left',
  fontSize: 15,
  color: 'var(--ng-fg, #111827)',
  cursor: 'pointer',
};
