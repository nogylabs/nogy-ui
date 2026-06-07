import { useState } from 'react';
import { Edit, Image, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import {
  cardBodyStyle,
  cardHeaderStyle,
  cardShellStyle,
  cardSubtitleStyle,
  cardTitleStyle,
  cancelTextStyle,
  inputStyle,
} from './settings/settingsCardStyles';
import LogoUploadModal from './settings/LogoUploadModal';

type InstanceSettingsCardProps = {
  applicationName: string;
  tokenTTL: number;
  defaultTimezone: string;
  logo: string | null;
  smtpEnabled: boolean;
  isReadOnly: boolean;
  editingName: boolean;
  editingTokenTTL: boolean;
  editingTimezone: boolean;
  onApplicationNameChange: (value: string) => void;
  onTokenTTLChange: (value: number) => void;
  onDefaultTimezoneChange: (value: string) => void;
  onEditName: (editing: boolean) => void;
  onEditTokenTTL: (editing: boolean) => void;
  onEditTimezone: (editing: boolean) => void;
  onSaveAppName: () => void;
  onSaveTokenTTL: () => void;
  onSaveTimezone: () => void;
  onCancelName: () => void;
  onCancelTokenTTL: () => void;
  onCancelTimezone: () => void;
  onLogoUpload: (file: File) => Promise<void>;
  onDeleteLogo: () => Promise<void>;
};

const columnLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

export default function InstanceSettingsCard({
  applicationName,
  tokenTTL,
  defaultTimezone,
  logo,
  smtpEnabled,
  isReadOnly,
  editingName,
  editingTokenTTL,
  editingTimezone,
  onApplicationNameChange,
  onTokenTTLChange,
  onDefaultTimezoneChange,
  onEditName,
  onEditTokenTTL,
  onEditTimezone,
  onSaveAppName,
  onSaveTokenTTL,
  onSaveTimezone,
  onCancelName,
  onCancelTokenTTL,
  onCancelTimezone,
  onLogoUpload,
  onDeleteLogo,
}: InstanceSettingsCardProps) {
  const [logoModalOpen, setLogoModalOpen] = useState(false);

  const gridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 20,
  };

  return (
    <div style={cardShellStyle}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Instance settings</div>
        <div style={cardSubtitleStyle}>Branding, token lifetime, and default timezone for new users.</div>
      </div>
      <div style={cardBodyStyle}>
        <div style={gridStyle}>
          <div>
            <div style={columnLabelStyle}>Logo</div>
            <div
              style={{
                border: '1px solid #EAECF0',
                borderRadius: 8,
                padding: 12,
                minHeight: 88,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                background: '#F9FAFB',
              }}
            >
              {logo ? (
                <img src={logo} alt="Instance logo" style={{ maxWidth: '100%', maxHeight: 56, objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: 12, color: '#98A2B3' }}>No logo</span>
              )}
              {!isReadOnly ? (
                <button
                  type="button"
                  onClick={() => setLogoModalOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#175CD3',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <Image size={14} />
                  Change logo
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <div style={columnLabelStyle}>Application name</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {editingName ? (
                <>
                  <input
                    type="text"
                    value={applicationName}
                    onChange={(e) => onApplicationNameChange(e.target.value)}
                    style={inputStyle}
                    autoFocus
                  />
                  <ActionIconButton icon={Save} onClick={onSaveAppName} title="Save" color="#10B981" size={18} />
                  <button type="button" onClick={onCancelName} style={cancelTextStyle}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>{applicationName}</span>
                  {!isReadOnly ? (
                    <ActionIconButton icon={Edit} onClick={() => onEditName(true)} title="Edit application name" />
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div>
            <div style={columnLabelStyle}>Password token duration</div>
            <p style={{ fontSize: 12, color: '#667085', margin: '0 0 8px' }}>
              Hours before activation and reset tokens expire.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {editingTokenTTL ? (
                <>
                  <input
                    type="number"
                    value={tokenTTL}
                    onChange={(e) => onTokenTTLChange(parseInt(e.target.value, 10) || 48)}
                    style={{ ...inputStyle, width: 100, flex: 'none' }}
                    min={1}
                    max={720}
                    autoFocus
                  />
                  <span style={{ fontSize: 14, color: '#667085' }}>hours</span>
                  <ActionIconButton icon={Save} onClick={onSaveTokenTTL} title="Save" color="#10B981" size={18} />
                  <button type="button" onClick={onCancelTokenTTL} style={cancelTextStyle}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>{tokenTTL} hours</span>
                  {!isReadOnly ? (
                    <ActionIconButton icon={Edit} onClick={() => onEditTokenTTL(true)} title="Edit token duration" />
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div>
            <div style={columnLabelStyle}>Default timezone</div>
            <p style={{ fontSize: 12, color: '#667085', margin: '0 0 8px' }}>
              Applied to new users; they can change it in account settings.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {editingTimezone ? (
                <>
                  <select
                    value={defaultTimezone}
                    onChange={(e) => onDefaultTimezoneChange(e.target.value)}
                    style={{ ...inputStyle, width: 250, flex: 'none' }}
                    autoFocus
                  >
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="America/Chicago">America/Chicago (CST)</option>
                    <option value="America/Denver">America/Denver (MST)</option>
                    <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                    <option value="Europe/Paris">Europe/Paris (CET)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                    <option value="Asia/Shanghai">Asia/Shanghai (CST)</option>
                    <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
                  </select>
                  <ActionIconButton icon={Save} onClick={onSaveTimezone} title="Save" color="#10B981" size={18} />
                  <button type="button" onClick={onCancelTimezone} style={cancelTextStyle}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>{defaultTimezone}</span>
                  {!isReadOnly ? (
                    <ActionIconButton icon={Edit} onClick={() => onEditTimezone(true)} title="Edit timezone" />
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid #EAECF0',
          }}
        >
          <div style={{ fontSize: 14, fontWeight: 600, color: '#344054', marginBottom: 6 }}>Email (SMTP)</div>
          <p style={{ fontSize: 13, color: '#667085', marginBottom: 10, lineHeight: 1.5 }}>
            Configure SMTP and email delivery on the notifications page.
            {smtpEnabled ? ' Delivery is currently enabled.' : ' Delivery is not enabled yet.'}
          </p>
          <Link to="/settings/notifications" style={{ fontSize: 14, fontWeight: 600, color: '#175CD3' }}>
            Open notifications &amp; email →
          </Link>
        </div>
      </div>

      <LogoUploadModal
        open={logoModalOpen}
        currentLogo={logo}
        isReadOnly={isReadOnly}
        onClose={() => setLogoModalOpen(false)}
        onUpload={onLogoUpload}
        onDelete={onDeleteLogo}
      />
    </div>
  );
}
