import type { AppearancePreset } from './loginTokens';
import { applyOrgShellVars, type CustomColors } from './shellVars';

export type PublicAppearancePayload = {
  appearancePreset: AppearancePreset;
  custom: CustomColors | null;
  density: 'comfortable' | 'compact' | null;
};

function apiBase(): string {
  return ((window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL ||
    '') as string;
}

function parseAppearanceBody(data: Record<string, unknown>): PublicAppearancePayload {
  const preset = (String(data.appearancePreset || 'LIGHT').toUpperCase() || 'LIGHT') as AppearancePreset;
  const custom =
    preset === 'CUSTOM' && typeof data.appearanceCustomSidebar === 'string'
      ? {
          sidebar: data.appearanceCustomSidebar,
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
  return { appearancePreset: preset, custom, density };
}

/** NGDEV-369-P1 — unauthenticated org appearance (no secrets). */
export async function fetchPublicAppearance(): Promise<PublicAppearancePayload> {
  const fallback: PublicAppearancePayload = { appearancePreset: 'LIGHT', custom: null, density: null };
  try {
    const res = await fetch(`${apiBase()}/api/system/settings/appearance/public`, {
      credentials: 'include',
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Record<string, unknown>;
    if (data.success === false) return fallback;
    return parseAppearanceBody(data);
  } catch {
    return fallback;
  }
}

/** Authenticated org appearance (same shape as public). */
export async function fetchAuthenticatedAppearance(): Promise<PublicAppearancePayload> {
  const fallback: PublicAppearancePayload = { appearancePreset: 'LIGHT', custom: null, density: null };
  try {
    const res = await fetch(`${apiBase()}/api/system/settings/appearance`, {
      credentials: 'include',
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Record<string, unknown>;
    if (data.success === false) return fallback;
    return parseAppearanceBody(data);
  } catch {
    return fallback;
  }
}

export function applyAppearancePayload(org: PublicAppearancePayload): void {
  applyOrgShellVars(org.appearancePreset, org.custom);
  document.documentElement.setAttribute(
    'data-layout-density',
    org.density === 'compact' ? 'compact' : 'comfortable',
  );
}

/** Early boot for auth routes — reduces FOUC (Q369.8). */
export function bootPublicAppearance(): void {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem('token')) return;
  void fetchPublicAppearance().then(applyAppearancePayload);
}
