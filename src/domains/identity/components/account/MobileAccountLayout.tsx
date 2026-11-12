import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Clock3, Globe2, KeyRound, LockKeyhole, Palette, Trash2, X } from 'lucide-react';
import AccountSidebar from './AccountSidebar';
import AccountInformationDisclosure from './AccountInformationDisclosure';
import PersonalAccessTokensSection from './PersonalAccessTokensSection';
import SettingsRow from './SettingsRow';
import SettingsSection from './SettingsSection';
import WorkspaceMembershipTable from './WorkspaceMembershipTable';
import type { AccountWorkspaceRow } from '../../types/account-workspaces';
import { usePreferences } from '../../../../shared/lib/usePreferences';
import { invalidateOrgAppearanceCache } from '../../../../shared/theme/ThemeProvider';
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

type AccountAppearanceChoice = 'FOLLOW_ORG' | 'CUSTOM';

const ACCOUNT_APPEARANCE_LABELS: Record<AccountAppearanceChoice, string> = {
  FOLLOW_ORG: 'Follow enterprise',
  CUSTOM: 'Custom',
};

export default function MobileAccountLayout(props: Props) {
  const navigate = useNavigate();
  const [tokensOpen, setTokensOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const { preferences, setNamespace } = usePreferences();
  const mode = ((preferences as any)?.appearance?.mode as AppearanceMode | undefined) || 'FOLLOW_ORG';
  const hasConfigure = Boolean((preferences as any)?.layout?.configure?.mode);
  const resolved: AccountAppearanceChoice = mode === 'CUSTOM' || hasConfigure ? 'CUSTOM' : 'FOLLOW_ORG';

  const selectAppearance = async (next: AccountAppearanceChoice) => {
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
            Follow the organisation shell, or customise a personal layout
          </p>
          {(Object.keys(ACCOUNT_APPEARANCE_LABELS) as AccountAppearanceChoice[]).map((key) => {
            const active = resolved === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  void selectAppearance(key).then(() => setAppearanceOpen(false));
                }}
                style={{
                  ...choiceStyle,
                  borderColor: active ? 'var(--ng-focus, #98a2b3)' : 'var(--ng-border, #EAECF0)',
                  background: active ? 'var(--ng-selected, #F2F4F7)' : 'var(--ng-surface-panel, #fff)',
                  fontWeight: active ? 700 : 500,
                }}
              >
                {ACCOUNT_APPEARANCE_LABELS[key]}
              </button>
            );
          })}
          <button
            type="button"
            disabled={resolved !== 'CUSTOM'}
            onClick={() => navigate('/account/configure-layout')}
            style={{
              ...choiceStyle,
              marginTop: 8,
              opacity: resolved === 'CUSTOM' ? 1 : 0.5,
              cursor: resolved === 'CUSTOM' ? 'pointer' : 'not-allowed',
            }}
          >
            Customize layout
          </button>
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
              value={ACCOUNT_APPEARANCE_LABELS[resolved]}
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
