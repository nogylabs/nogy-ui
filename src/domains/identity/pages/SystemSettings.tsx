import { useEffect, useState } from 'react';
import { Edit, Save } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandingSection from '../components/BrandingSection';
import RegistrationSection from '../components/RegistrationSection';
import DevelopmentWorkspacesSection from '../components/DevelopmentWorkspacesSection';
import SearchReindexSection from '../components/SearchReindexSection';
import { getCurrentUser } from '../../../shared/lib/auth';
import ActionIconButton from '../../../shared/components/ActionIconButton';

type InstanceSettings = {
  id: string;
  applicationName?: string;
  passwordTokenTTLHours?: number;
  defaultTimezone?: string;
  smtpEnabled: boolean;
  smtpHost?: string;
  smtpPort?: number;
  smtpUsername?: string;
  smtpSecure?: boolean;
  fromEmail?: string;
  fromName?: string;
  replyToEmail?: string;
  logoData?: string;
  logoMimeType?: string;
  logoFileName?: string;
  selfRegistrationEnabled?: boolean;
  allowLoggedInUserDevelopmentWorkspaceCreate?: boolean;
  accessRequestExpirationDays?: number;
};

export default function SystemSettings() {
  const [settings, setSettings] = useState<InstanceSettings | null>(null);
  const [applicationName, setApplicationName] = useState('NoGira');
  const [tokenTTL, setTokenTTL] = useState(48);
  const [defaultTimezone, setDefaultTimezone] = useState('UTC');
  const [editingName, setEditingName] = useState(false);
  const [editingTokenTTL, setEditingTokenTTL] = useState(false);
  const [editingTimezone, setEditingTimezone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [logo, setLogo] = useState<string | null>(null);
  const [logoMimeType, setLogoMimeType] = useState<string | null>(null);
  const [logoFileName, setLogoFileName] = useState<string | null>(null);
  const [selfRegistrationEnabled, setSelfRegistrationEnabled] = useState(false);
  const [expirationDays, setExpirationDays] = useState(30);
  const [userDevWorkspaceCreateEnabled, setUserDevWorkspaceCreateEnabled] = useState(true);
  
  const currentUser = getCurrentUser();
  const isReadOnly = currentUser?.globalRole === 'ADMIN';
  const isSystemAdmin = currentUser?.globalRole === 'SYSTEM_ADMIN';

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings`, { credentials: 'include' });
      const data = await response.json();
      setSettings(data);
      setApplicationName(data?.applicationName || 'NoGira');
      setTokenTTL(data?.passwordTokenTTLHours || 48);
      setDefaultTimezone(data?.defaultTimezone || 'UTC');
      setLogo(data?.logoData || null);
      setLogoMimeType(data?.logoMimeType || null);
      setLogoFileName(data?.logoFileName || null);
      setSelfRegistrationEnabled(data?.selfRegistrationEnabled ?? false);
      setUserDevWorkspaceCreateEnabled(data?.allowLoggedInUserDevelopmentWorkspaceCreate ?? true);
      setExpirationDays(data?.accessRequestExpirationDays ?? 30);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAppName = async () => {
    console.log('Save application name:', applicationName);
    setEditingName(false);
  };

  const handleSaveTokenTTL = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ passwordTokenTTLHours: tokenTTL }),
      });

      if (!response.ok) {
        alert('Failed to update token duration');
        return;
      }

      setEditingTokenTTL(false);
      fetchSettings();
    } catch (error) {
      console.error('Failed to update token duration:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleSaveTimezone = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ defaultTimezone }),
      });

      if (!response.ok) {
        alert('Failed to update default timezone');
        return;
      }

      setEditingTimezone(false);
      fetchSettings();
    } catch (error) {
      console.error('Failed to update default timezone:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      alert('Invalid file type. Supported formats: PNG, JPG, SVG');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('File size must be less than 2MB');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      
      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
        const response = await fetch(`${base}/api/system/settings/logo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            logoData: base64String,
            mimeType: file.type,
            fileName: file.name,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          alert(data.message || 'Failed to upload logo');
          return;
        }

        fetchSettings();
        e.target.value = '';
      } catch (error) {
        console.error('Failed to upload logo:', error);
        alert('Network error. Please try again.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteLogo = async () => {
    if (!confirm('Are you sure you want to remove the logo?')) {
      return;
    }

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings/logo`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        alert('Failed to remove logo');
        return;
      }

      fetchSettings();
    } catch (error) {
      console.error('Failed to delete logo:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleToggleRegistration = async (newValue: boolean) => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings/registration`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ selfRegistrationEnabled: newValue }),
      });

      if (!response.ok) {
        alert('Failed to update registration settings');
        return;
      }

      setSelfRegistrationEnabled(newValue);
      fetchSettings();
    } catch (error) {
      console.error('Failed to update registration settings:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleToggleUserDevWorkspaceCreate = async (newValue: boolean) => {
    if (isReadOnly) return;
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings/workspace-creation`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ allowLoggedInUserDevelopmentWorkspaceCreate: newValue }),
      });

      if (!response.ok) {
        alert('Failed to update workspace creation settings');
        return;
      }

      setUserDevWorkspaceCreateEnabled(newValue);
      fetchSettings();
    } catch (error) {
      console.error('Failed to update workspace creation settings:', error);
      alert('Network error. Please try again.');
    }
  };

  const handleExpirationBlur = async () => {
    if (isReadOnly) return;
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/system/settings/registration`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accessRequestExpirationDays: expirationDays }),
      });

      if (!response.ok) {
        alert('Failed to update expiration days');
        fetchSettings();
        return;
      }

      fetchSettings();
    } catch (error) {
      console.error('Failed to update expiration days:', error);
      alert('Network error. Please try again.');
      fetchSettings();
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading settings...</div>;
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 24 }}>System Settings</h2>

      {/* Application Name */}
      <div style={sectionStyle}>
        <h3 style={sectionTitleStyle}>Application Name</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {editingName ? (
            <>
              <input
                type="text"
                value={applicationName}
                onChange={(e) => setApplicationName(e.target.value)}
                style={inputStyle}
                autoFocus
              />
              <ActionIconButton icon={Save} onClick={handleSaveAppName} title="Save" color="#10B981" size={18} />
              <button onClick={() => setEditingName(false)} style={cancelTextStyle}>Cancel</button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 16, fontWeight: 500 }}>{applicationName}</span>
              {!isReadOnly && (
                <ActionIconButton icon={Edit} onClick={() => setEditingName(true)} title="Edit" />
              )}
            </>
          )}
        </div>
      </div>

      {/* Token Duration */}
      <div style={sectionStyle}>
        <h3 style={sectionTitleStyle}>Password Token Duration</h3>
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 12 }}>
          Time (in hours) before activation/reset tokens expire
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {editingTokenTTL ? (
            <>
              <input
                type="number"
                value={tokenTTL}
                onChange={(e) => setTokenTTL(parseInt(e.target.value) || 48)}
                style={{ ...inputStyle, width: 100 }}
                min="1"
                max="720"
                autoFocus
              />
              <span style={{ fontSize: 14, color: '#667085' }}>hours</span>
              <ActionIconButton icon={Save} onClick={handleSaveTokenTTL} title="Save" color="#10B981" size={18} />
              <button onClick={() => { setEditingTokenTTL(false); setTokenTTL(settings?.passwordTokenTTLHours || 48); }} style={cancelTextStyle}>Cancel</button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 16, fontWeight: 500 }}>{tokenTTL} hours</span>
              {!isReadOnly && (
                <ActionIconButton icon={Edit} onClick={() => setEditingTokenTTL(true)} title="Edit" />
              )}
            </>
          )}
        </div>
      </div>

      {/* Default Timezone */}
      <div style={sectionStyle}>
        <h3 style={sectionTitleStyle}>Default Timezone</h3>
        <p style={{ fontSize: 13, color: '#667085', marginBottom: 12 }}>
          Default timezone for new users (users can change their own timezone in account settings)
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {editingTimezone ? (
            <>
              <select
                value={defaultTimezone}
                onChange={(e) => setDefaultTimezone(e.target.value)}
                style={{ ...inputStyle, width: 250 }}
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
              <ActionIconButton icon={Save} onClick={handleSaveTimezone} title="Save" color="#10B981" size={18} />
              <button onClick={() => { setEditingTimezone(false); setDefaultTimezone(settings?.defaultTimezone || 'UTC'); }} style={cancelTextStyle}>Cancel</button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 16, fontWeight: 500 }}>{defaultTimezone}</span>
              {!isReadOnly && (
                <ActionIconButton icon={Edit} onClick={() => setEditingTimezone(true)} title="Edit" />
              )}
            </>
          )}
        </div>
      </div>

      <BrandingSection
        logo={logo}
        logoFileName={logoFileName}
        logoMimeType={logoMimeType}
        isReadOnly={isReadOnly}
        onLogoUpload={handleLogoUpload}
        onDeleteLogo={handleDeleteLogo}
      />

      <RegistrationSection
        selfRegistrationEnabled={selfRegistrationEnabled}
        smtpEnabled={Boolean(settings?.smtpEnabled)}
        expirationDays={expirationDays}
        isReadOnly={isReadOnly}
        onToggleRegistration={handleToggleRegistration}
        onExpirationChange={setExpirationDays}
        onExpirationBlur={handleExpirationBlur}
      />

      <DevelopmentWorkspacesSection
        enabled={userDevWorkspaceCreateEnabled}
        isReadOnly={isReadOnly}
        onToggle={handleToggleUserDevWorkspaceCreate}
      />

      {isSystemAdmin && <SearchReindexSection />}

      <div style={sectionStyle}>
        <h3 style={sectionTitleStyle}>Email &amp; notifications</h3>
        <p style={{ fontSize: 14, color: '#667085', marginBottom: 12 }}>
          SMTP and instance-level notification toggles live under the notifications hub.
        </p>
        <Link to="/settings/notifications" style={{ fontSize: 14, fontWeight: 600, color: '#175CD3' }}>
          Open notifications &amp; email →
        </Link>
      </div>
    </div>
  );
}

const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: '#fff' };
const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', flex: 1, maxWidth: 300 };
const cancelTextStyle: React.CSSProperties = { background: 'none', border: 'none', color: '#667085', cursor: 'pointer', fontSize: 14 };
