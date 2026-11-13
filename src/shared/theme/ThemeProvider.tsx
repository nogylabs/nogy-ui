import { useEffect } from 'react';
import { usePreferences } from '../lib/usePreferences';
import type { AppearanceMode, AppearancePreset } from './loginTokens';
import {
  applyConfigureLayoutShell,
  applyOrgShellVars,
  applyPersonalSurfaceTheme,
  type ConfigureLayoutShell,
  type CustomColors,
} from './shellVars';

type OrgAppearance = {
  appearancePreset: AppearancePreset;
  custom: CustomColors | null;
  density: 'comfortable' | 'compact' | null;
};

let cachedOrg: OrgAppearance | null = null;

async function fetchOrgAppearance(): Promise<OrgAppearance> {
  const apiBase = (window as any)._env_?.REACT_APP_API_BASE_URL as string;
  // NG-766-P1: avoid authenticated appearance call before login (anonymous 401 noise).
  if (!localStorage.getItem('token')) {
    return { appearancePreset: 'LIGHT', custom: null, density: null };
  }
  const res = await fetch(`${apiBase}/api/system/settings/appearance`, { credentials: 'include' });
  if (!res.ok) {
    return { appearancePreset: 'LIGHT', custom: null, density: null };
  }
  const data = await res.json();
  const preset = (data.appearancePreset || 'LIGHT') as AppearancePreset;
  const custom =
    preset === 'CUSTOM' && data.appearanceCustomSidebar
      ? {
          sidebar: data.appearanceCustomSidebar as string,
          header: (data.appearanceCustomHeader as string) || '#ffffff',
          background: (data.appearanceCustomBackground as string) || '#ffffff',
          sidebarFg: (data.appearanceCustomSidebarFg as string) || undefined,
          selected: (data.appearanceCustomSelected as string) || undefined,
          selectedFg: (data.appearanceCustomSelectedFg as string) || undefined,
          primary: (data.appearanceCustomPrimary as string) || undefined,
          primaryFg: (data.appearanceCustomPrimaryFg as string) || undefined,
        }
      : null;
  const density =
    data.appearanceDensity === 'compact'
      ? 'compact'
      : data.appearanceDensity === 'comfortable'
        ? 'comfortable'
        : null;
  cachedOrg = { appearancePreset: preset, custom, density };
  return cachedOrg;
}

function resolvePersonalTone(mode: AppearanceMode | undefined): 'light' | 'dark' | 'follow' {
  const m = mode || 'FOLLOW_ORG';
  if (m === 'FOLLOW_ORG' || m === 'CUSTOM') return 'follow';
  if (m === 'LIGHT') return 'light';
  if (m === 'DARK') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { preferences, syncState } = usePreferences();
  const mode = (preferences as any)?.appearance?.mode as AppearanceMode | undefined;
  const configure = (preferences as any)?.layout?.configure as ConfigureLayoutShell | undefined;

  useEffect(() => {
    if (syncState === 'loading') return;
    let cancelled = false;
    const apply = async () => {
      // Personal shell only when Account Appearance is Custom (NG-756-PX11).
      if (mode === 'CUSTOM' && configure?.mode) {
        applyConfigureLayoutShell(configure);
        return;
      }
      const tone = resolvePersonalTone(mode);
      if (tone === 'follow') {
        const org = cachedOrg || (await fetchOrgAppearance());
        if (cancelled) return;
        applyPersonalSurfaceTheme('light');
        applyOrgShellVars(org.appearancePreset, org.custom);
        document.documentElement.setAttribute(
          'data-layout-density',
          org.density === 'compact' ? 'compact' : 'comfortable',
        );
      } else if (tone === 'dark') {
        applyOrgShellVars('STANDARD', null);
        applyPersonalSurfaceTheme('dark');
        document.documentElement.setAttribute('data-layout-density', 'comfortable');
      } else {
        applyOrgShellVars('LIGHT', null);
        applyPersonalSurfaceTheme('light');
        document.documentElement.setAttribute('data-layout-density', 'comfortable');
      }
    };
    void apply();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = () => {
      if (mode === 'CUSTOM' && configure?.mode) return;
      if ((mode || 'FOLLOW_ORG') === 'MATCH_DEVICE') void apply();
    };
    mq.addEventListener?.('change', onMq);

    const onNav = () => {
      cachedOrg = null;
      void apply();
    };
    window.addEventListener('focus', onNav);

    return () => {
      cancelled = true;
      mq.removeEventListener?.('change', onMq);
      window.removeEventListener('focus', onNav);
    };
  }, [mode, syncState, configure]);

  return <>{children}</>;
}

export function invalidateOrgAppearanceCache() {
  cachedOrg = null;
}
