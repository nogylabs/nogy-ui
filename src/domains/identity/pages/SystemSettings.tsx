import { useEffect, useState } from 'react';
import InstanceSettingsCard from '../components/InstanceSettingsCard';
import AppearanceSettingsCard, { type AppearanceSnapshot } from '../components/AppearanceSettingsCard';
import { invalidateOrgAppearanceCache } from '../../../shared/theme/ThemeProvider';
import { applyOrgShellVars } from '../../../shared/theme/shellVars';
import type { AppearancePreset } from '../../../shared/theme/loginTokens';
import RegistrationLifecycleSettingsCard, {
  type GeneralToggleField,
} from '../components/RegistrationLifecycleSettingsCard';
import WorkspaceSettingsCard from '../components/WorkspaceSettingsCard';
import CatalogueManagersSettingsCard from '../../catalogue/components/CatalogueManagersSettingsCard';
import { getCurrentUser } from '../../../shared/lib/auth';
import { showNotice } from '../../../shared/components/notice';

type InstanceSettings = {
  id: string;
  applicationName?: string;
  passwordTokenTTLHours?: number;
  defaultTimezone?: string;
  smtpEnabled: boolean;
  logoData?: string;
  customerSelfRegistrationEnabled?: boolean;
  userSelfRegistrationEnabled?: boolean;
  allowLoggedInUserDevelopmentWorkspaceCreate?: boolean;
  accessRequestExpirationDays?: number;
  allowAccountDeletion?: boolean;
  allowUserArchiving?: boolean;
  allowUserAnonymization?: boolean;
  enableOnboardingWizard?: boolean;
};

export default function SystemSettings() {
  const [settings, setSettings] = useState<InstanceSettings | null>(null);
  const [applicationName, setApplicationName] = useState('NoGy');
  const [tokenTTL, setTokenTTL] = useState(48);
  const [defaultTimezone, setDefaultTimezone] = useState('UTC');
  const [editingName, setEditingName] = useState(false);
  const [editingTokenTTL, setEditingTokenTTL] = useState(false);
  const [editingTimezone, setEditingTimezone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [logo, setLogo] = useState<string | null>(null);
  const [appearance, setAppearance] = useState<AppearanceSnapshot>({
    appearancePreset: 'LIGHT',
    appearanceCustomSidebar: null,
    appearanceCustomHeader: null,
    appearanceCustomBackground: null,
    appearanceCustomSidebarFg: null,
    appearanceCustomSelected: null,
    appearanceCustomSelectedFg: null,
    appearanceCustomPrimary: null,
    appearanceCustomPrimaryFg: null,
    appearanceDensity: null,
    updatedAt: null,
  });
  const [customerSelfRegistrationEnabled,setCustomerSelfRegistrationEnabled]=useState(false);
  const [userSelfRegistrationEnabled, setUserSelfRegistrationEnabled] = useState(false);
  const [expirationDays, setExpirationDays] = useState(30);
  const [userDevWorkspaceCreateEnabled, setUserDevWorkspaceCreateEnabled] = useState(true);
  const [allowAccountDeletion, setAllowAccountDeletion] = useState(true);
  const [allowUserArchiving, setAllowUserArchiving] = useState(true);
  const [allowUserAnonymization, setAllowUserAnonymization] = useState(true);
  const [enableOnboardingWizard, setEnableOnboardingWizard] = useState(true);

  const currentUser = getCurrentUser();
  const isReadOnly = currentUser?.globalRole === 'ADMIN';
  const isSystemAdmin = currentUser?.globalRole === 'SYSTEM_ADMIN';

  const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL as string;

  useEffect(() => {
    void fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch(`${apiBase()}/api/system/settings`, { credentials: 'include' });
      const data = (await response.json()) as InstanceSettings;
      setSettings(data);
      setApplicationName(data?.applicationName || 'NoGy');
      setTokenTTL(data?.passwordTokenTTLHours || 48);
      setDefaultTimezone(data?.defaultTimezone || 'UTC');
      setLogo(data?.logoData || null);
      setCustomerSelfRegistrationEnabled(data?.customerSelfRegistrationEnabled??false);
      setUserSelfRegistrationEnabled(data?.userSelfRegistrationEnabled ?? false);
      setUserDevWorkspaceCreateEnabled(data?.allowLoggedInUserDevelopmentWorkspaceCreate ?? true);
      setExpirationDays(data?.accessRequestExpirationDays ?? 30);
      setAllowAccountDeletion(data?.allowAccountDeletion ?? true);
      setAllowUserArchiving(data?.allowUserArchiving ?? true);
      setAllowUserAnonymization(data?.allowUserAnonymization ?? true);
      setEnableOnboardingWizard(data?.enableOnboardingWizard ?? true);
      try {
        const appRes = await fetch(`${apiBase()}/api/system/settings/appearance`, { credentials: 'include' });
        if (appRes.ok) {
          const app = await appRes.json();
          const snap: AppearanceSnapshot = {
            appearancePreset: (app.appearancePreset || 'LIGHT') as AppearancePreset,
            appearanceCustomSidebar: app.appearanceCustomSidebar || null,
            appearanceCustomHeader: app.appearanceCustomHeader || null,
            appearanceCustomBackground: app.appearanceCustomBackground || null,
            appearanceCustomSidebarFg: app.appearanceCustomSidebarFg || null,
            appearanceCustomSelected: app.appearanceCustomSelected || null,
            appearanceCustomSelectedFg: app.appearanceCustomSelectedFg || null,
            appearanceCustomPrimary: app.appearanceCustomPrimary || null,
            appearanceCustomPrimaryFg: app.appearanceCustomPrimaryFg || null,
            appearanceDensity:
              app.appearanceDensity === 'compact'
                ? 'compact'
                : app.appearanceDensity === 'comfortable'
                  ? 'comfortable'
                  : null,
            updatedAt: app.updatedAt || null,
          };
          setAppearance(snap);
          applyOrgShellVars(
            snap.appearancePreset,
            snap.appearanceCustomSidebar
              ? {
                  sidebar: snap.appearanceCustomSidebar,
                  header: snap.appearanceCustomHeader || '#ffffff',
                  background: snap.appearanceCustomBackground || '#ffffff',
                  sidebarFg: snap.appearanceCustomSidebarFg || undefined,
                  selected: snap.appearanceCustomSelected || undefined,
                  selectedFg: snap.appearanceCustomSelectedFg || undefined,
                  primary: snap.appearanceCustomPrimary || undefined,
                  primaryFg: snap.appearanceCustomPrimaryFg || undefined,
                }
              : null,
          );
          document.documentElement.setAttribute(
            'data-layout-density',
            snap.appearanceDensity === 'compact' ? 'compact' : 'comfortable',
          );
        }
      } catch {
        /* appearance optional on older cores */
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAppName = async () => {
    const name = applicationName.trim();
    if (!name) {
      showNotice({ variant: 'warning', message: 'Application name is required' });
      return;
    }
    try {
      const response = await fetch(`${apiBase()}/api/system/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ applicationName: name }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update application name' });
        return;
      }
      setApplicationName(name);
      setEditingName(false);
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update application name:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleSaveTokenTTL = async () => {
    try {
      const response = await fetch(`${apiBase()}/api/system/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ passwordTokenTTLHours: tokenTTL }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update token duration' });
        return;
      }
      setEditingTokenTTL(false);
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update token duration:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleSaveTimezone = async () => {
    try {
      const response = await fetch(`${apiBase()}/api/system/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ defaultTimezone }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update default timezone' });
        return;
      }
      setEditingTimezone(false);
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update default timezone:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const uploadLogoFile = async (file: File) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      showNotice({ variant: 'warning', message: 'Invalid file type. Supported formats: PNG, JPG, SVG' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showNotice({ variant: 'warning', message: 'File size must be less than 2MB' });
      return;
    }

    const base64String = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

    const response = await fetch(`${apiBase()}/api/system/settings/logo`, {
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
      const data = await response.json().catch(() => ({}));
      showNotice({ variant: 'warning', message: (data as { message?: string }).message || 'Failed to upload logo' });
      return;
    }

    await fetchSettings();
  };

  const handleDeleteLogo = async () => {
    const response = await fetch(`${apiBase()}/api/system/settings/logo`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!response.ok) {
      showNotice({ variant: 'warning', message: 'Failed to remove logo' });
      return;
    }
    await fetchSettings();
  };

  const handleToggleRegistration = async (newValue: boolean, customerOnly=false) => {
    try {
      const response = await fetch(`${apiBase()}/api/system/settings/registration`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(customerOnly?{customerSelfRegistrationEnabled:newValue}:{ userSelfRegistrationEnabled: newValue }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update registration settings' });
        return;
      }
      if(customerOnly)setCustomerSelfRegistrationEnabled(newValue);else setUserSelfRegistrationEnabled(newValue);
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update registration settings:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleToggleGeneral = async (field: GeneralToggleField, newValue: boolean) => {
    if (isReadOnly) return;
    const prev = {
      allowAccountDeletion,
      allowUserArchiving,
      allowUserAnonymization,
      enableOnboardingWizard,
    };
    const setters = {
      allowAccountDeletion: setAllowAccountDeletion,
      allowUserArchiving: setAllowUserArchiving,
      allowUserAnonymization: setAllowUserAnonymization,
      enableOnboardingWizard: setEnableOnboardingWizard,
    };
    setters[field](newValue);

    try {
      const response = await fetch(`${apiBase()}/api/system/settings/general`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ [field]: newValue }),
      });
      if (!response.ok) {
        setters[field](prev[field]);
        showNotice({ variant: 'warning', message: 'Failed to update lifecycle settings' });
        return;
      }
      await fetchSettings();
    } catch (error) {
      setters[field](prev[field]);
      console.error('Failed to update general settings:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleToggleUserDevWorkspaceCreate = async (newValue: boolean) => {
    if (isReadOnly) return;
    try {
      const response = await fetch(`${apiBase()}/api/system/settings/workspace-creation`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ allowLoggedInUserDevelopmentWorkspaceCreate: newValue }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update workspace creation settings' });
        return;
      }
      setUserDevWorkspaceCreateEnabled(newValue);
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update workspace creation settings:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleExpirationBlur = async () => {
    if (isReadOnly) return;
    try {
      const response = await fetch(`${apiBase()}/api/system/settings/registration`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ accessRequestExpirationDays: expirationDays }),
      });
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to update expiration days' });
        await fetchSettings();
        return;
      }
      await fetchSettings();
    } catch (error) {
      console.error('Failed to update expiration days:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
      await fetchSettings();
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading settings...</div>;
  }

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 24 }}>System Settings</h2>

      <InstanceSettingsCard
        applicationName={applicationName}
        tokenTTL={tokenTTL}
        defaultTimezone={defaultTimezone}
        logo={logo}
        smtpEnabled={Boolean(settings?.smtpEnabled)}
        isReadOnly={isReadOnly}
        editingName={editingName}
        editingTokenTTL={editingTokenTTL}
        editingTimezone={editingTimezone}
        onApplicationNameChange={setApplicationName}
        onTokenTTLChange={setTokenTTL}
        onDefaultTimezoneChange={setDefaultTimezone}
        onEditName={setEditingName}
        onEditTokenTTL={setEditingTokenTTL}
        onEditTimezone={setEditingTimezone}
        onSaveAppName={() => void handleSaveAppName()}
        onSaveTokenTTL={() => void handleSaveTokenTTL()}
        onSaveTimezone={() => void handleSaveTimezone()}
        onCancelName={() => {
          setEditingName(false);
          setApplicationName(settings?.applicationName || 'NoGy');
        }}
        onCancelTokenTTL={() => {
          setEditingTokenTTL(false);
          setTokenTTL(settings?.passwordTokenTTLHours || 48);
        }}
        onCancelTimezone={() => {
          setEditingTimezone(false);
          setDefaultTimezone(settings?.defaultTimezone || 'UTC');
        }}
        onLogoUpload={uploadLogoFile}
        onDeleteLogo={handleDeleteLogo}
      />

      <div style={{ marginTop: 16 }}>
        <AppearanceSettingsCard
          key={`${appearance.appearancePreset}-${appearance.updatedAt || 'x'}`}
          initial={appearance}
          isReadOnly={isReadOnly}
          onSaved={(next) => {
            setAppearance(next);
            invalidateOrgAppearanceCache();
          }}
        />
      </div>

      <RegistrationLifecycleSettingsCard
        userSelfRegistrationEnabled={userSelfRegistrationEnabled}
        smtpEnabled={Boolean(settings?.smtpEnabled)}
        expirationDays={expirationDays}
        allowAccountDeletion={allowAccountDeletion}
        allowUserArchiving={allowUserArchiving}
        allowUserAnonymization={allowUserAnonymization}
        enableOnboardingWizard={enableOnboardingWizard}
        isReadOnly={isReadOnly}
        customerSelfRegistrationEnabled={customerSelfRegistrationEnabled}
        onToggleCustomer={v=>void handleToggleRegistration(v,true)}
        onToggleRegistration={(v) => void handleToggleRegistration(v)}
        onExpirationChange={setExpirationDays}
        onExpirationBlur={() => void handleExpirationBlur()}
        onToggleGeneral={(field, v) => void handleToggleGeneral(field, v)}
      />

      <WorkspaceSettingsCard
        userDevWorkspaceCreateEnabled={userDevWorkspaceCreateEnabled}
        isReadOnly={isReadOnly}
        showSearchReindex={isSystemAdmin}
        onToggleUserDevWorkspaceCreate={(v) => void handleToggleUserDevWorkspaceCreate(v)}
      />

      <CatalogueManagersSettingsCard
        isReadOnly={!(isSystemAdmin || currentUser?.globalRole === 'ADMIN')}
      />
    </div>
  );
}
