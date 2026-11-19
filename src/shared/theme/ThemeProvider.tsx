import { useEffect } from 'react';
import { usePreferences } from '../lib/usePreferences';
import type { AppearanceMode } from './loginTokens';
import {
  applyConfigureLayoutShell,
  applyOrgShellVars,
  applyPersonalSurfaceTheme,
  type ConfigureLayoutShell,
} from './shellVars';
import {
  applyAppearancePayload,
  fetchAuthenticatedAppearance,
  fetchPublicAppearance,
  type PublicAppearancePayload,
} from './publicAppearance';

let cachedOrg: PublicAppearancePayload | null = null;

async function fetchOrgAppearance(): Promise<PublicAppearancePayload> {
  // NGDEV-369-P1: unauthenticated → public appearance (not forced LIGHT).
  // NG-766-P1: avoid authenticated appearance call before login (401 noise).
  const org = localStorage.getItem('token')
    ? await fetchAuthenticatedAppearance()
    : await fetchPublicAppearance();
  cachedOrg = org;
  return org;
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
  const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('token'));

  useEffect(() => {
    // Pre-auth: apply org appearance immediately (do not wait for prefs sync).
    if (!hasToken) {
      let cancelled = false;
      void (async () => {
        const org = cachedOrg || (await fetchOrgAppearance());
        if (cancelled) return;
        applyAppearancePayload(org);
      })();
      return () => {
        cancelled = true;
      };
    }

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
  }, [mode, syncState, configure, hasToken]);

  return <>{children}</>;
}

export function invalidateOrgAppearanceCache() {
  cachedOrg = null;
}
