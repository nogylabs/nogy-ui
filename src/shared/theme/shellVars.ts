import { LOGIN_TOKENS, type AppearancePreset } from './loginTokens';
import { applyBrandLogoPack } from './brandLogo';
import { isValidHex, mixHex, pickAccessibleFg, relativeLuminance, resolveAccessibleFg } from './contrast';

export const DEFAULT_PRIMARY = '#111827';
export const DEFAULT_PRIMARY_FG = '#ffffff';

export type CustomColors = {
  sidebar: string;
  header: string;
  background: string;
  /** Optional sample Configure overrides (NG-756-PX3). */
  sidebarFg?: string;
  selected?: string;
  selectedFg?: string;
  /** NG-756-PX5 primary CTA */
  primary?: string;
  primaryFg?: string;
};

export type ConfigureLayoutShell = {
  mode: 'light' | 'standard' | 'custom';
  sidebarBackground: string;
  sidebarText: string;
  accentColor: string;
  accentText: string;
  pageBackground: string;
  density: 'comfortable' | 'compact';
  primaryButton?: string;
  primaryButtonText?: string;
};

export const DEFAULT_CONFIGURE_LAYOUT: ConfigureLayoutShell = {
  mode: 'light',
  sidebarBackground: '#f8fafc',
  sidebarText: '#171717',
  accentColor: '#e9ebef',
  accentText: '#030213',
  pageBackground: '#ffffff',
  density: 'comfortable',
  primaryButton: DEFAULT_PRIMARY,
  primaryButtonText: DEFAULT_PRIMARY_FG,
};

export const STANDARD_CONFIGURE_LAYOUT: ConfigureLayoutShell = {
  mode: 'standard',
  sidebarBackground: '#030213',
  sidebarText: '#ffffff',
  accentColor: '#16834a',
  accentText: '#ffffff',
  pageBackground: '#ffffff',
  density: 'comfortable',
  primaryButton: DEFAULT_PRIMARY,
  primaryButtonText: DEFAULT_PRIMARY_FG,
};

export type DerivedCustom = CustomColors & {
  sidebarFg: string;
  headerFg: string;
  backgroundFg: string;
  selectedFgResolved: string;
  primaryResolved: string;
  primaryFgResolved: string;
  sidebarHover: string;
  sidebarSelected: string;
  border: string;
  muted: string;
};

const DARK = {
  canvas: '#121417',
  panel: '#1a1d21',
  chrome: '#0f1114',
  fg: '#F5F5F6',
  muted: '#A0A4AB',
  border: '#2E3238',
  hover: '#242830',
  selected: '#2C3138',
  focus: '#98a2b3',
} as const;

export function deriveCustom(colors: CustomColors): { ok: true; derived: DerivedCustom } | { ok: false; message: string } {
  for (const key of ['sidebar', 'header', 'background'] as const) {
    if (!isValidHex(colors[key])) return { ok: false, message: `Invalid ${key} colour` };
  }
  for (const key of ['sidebarFg', 'selected', 'selectedFg', 'primary', 'primaryFg'] as const) {
    const v = colors[key];
    if (v != null && !isValidHex(v)) return { ok: false, message: `Invalid ${key} colour` };
  }
  const side = resolveAccessibleFg(colors.sidebar, colors.sidebarFg);
  const head = resolveAccessibleFg(colors.header, null);
  const bg = resolveAccessibleFg(colors.background, null);
  const selectedBase = colors.selected || mixHex(colors.sidebar, side?.fg || '#ffffff', 0.14);
  const selectedFg = resolveAccessibleFg(selectedBase, colors.selectedFg);
  const primaryBase = colors.primary || DEFAULT_PRIMARY;
  if (!isValidHex(primaryBase)) return { ok: false, message: 'Invalid primary colour' };
  const primaryFg = resolveAccessibleFg(primaryBase, colors.primaryFg || DEFAULT_PRIMARY_FG);
  if (!side || !head || !bg || !selectedFg || !primaryFg) {
    return { ok: false, message: 'Each Custom colour must support text/icons at 4.5:1 contrast' };
  }
  const sidebarFg = side.fg;
  return {
    ok: true,
    derived: {
      ...colors,
      sidebarFg,
      headerFg: head.fg,
      backgroundFg: bg.fg,
      selectedFgResolved: selectedFg.fg,
      primaryResolved: primaryBase,
      primaryFgResolved: primaryFg.fg,
      sidebarHover: mixHex(colors.sidebar, sidebarFg, 0.08),
      sidebarSelected: colors.selected || mixHex(colors.sidebar, sidebarFg, 0.14),
      border: relativeIsLight(colors.sidebar) ? LOGIN_TOKENS.border : 'rgba(255,255,255,0.08)',
      muted: mixHex(sidebarFg, colors.sidebar, 0.4),
    },
  };
}

function relativeIsLight(hex: string): boolean {
  return relativeLuminance(hex) > 0.45;
}

function setVar(el: HTMLElement, name: string, value: string) {
  el.style.setProperty(name, value);
}

function applyPrimaryVars(
  primary: string,
  primaryFg: string,
  target: HTMLElement,
) {
  setVar(target, '--ng-primary', primary);
  setVar(target, '--ng-primary-fg', primaryFg);
}

/** Sync content text with page/canvas luminance (black↔white inversion). */
function applyContentFgFromBackground(background: string, target: HTMLElement) {
  const fg = pickAccessibleFg(background);
  if (!fg) return;
  setVar(target, '--ng-fg', fg.fg);
  setVar(target, '--ng-fg-muted', mixHex(fg.fg, background, 0.4));
  if (!relativeIsLight(background)) {
    setVar(target, '--ng-surface-canvas', background);
    setVar(target, '--ng-surface-panel', mixHex(background, '#ffffff', 0.08));
    setVar(target, '--ng-surface-chrome', mixHex(background, '#ffffff', 0.04));
    setVar(target, '--ng-border', mixHex(background, '#ffffff', 0.14));
    setVar(target, '--ng-hover', mixHex(background, '#ffffff', 0.1));
    setVar(target, '--ng-selected', mixHex(background, '#ffffff', 0.14));
    target.setAttribute('data-theme', 'dark');
    target.style.colorScheme = 'dark';
  }
}

/** Apply organisation shell vars (FOLLOW_ORG / admin preview). */
export function applyOrgShellVars(
  preset: AppearancePreset,
  custom: CustomColors | null,
  target: HTMLElement = document.documentElement,
): { ok: boolean; message?: string } {
  if (preset === 'LIGHT') {
    setVar(target, '--ng-shell-sidebar', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-header', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-bg', LOGIN_TOKENS.card);
    setVar(target, '--ng-shell-fg', LOGIN_TOKENS.text);
    // Mobile app bar + Topbar icons — always readable on header wash (NG-756-PX6)
    setVar(target, '--ng-shell-header-fg', LOGIN_TOKENS.muted);
    setVar(target, '--ng-shell-muted', LOGIN_TOKENS.muted);
    setVar(target, '--ng-shell-border', LOGIN_TOKENS.border);
    setVar(target, '--ng-shell-hover', LOGIN_TOKENS.selectedLight);
    setVar(target, '--ng-shell-selected', LOGIN_TOKENS.selectedLight);
    setVar(target, '--ng-shell-selected-fg', LOGIN_TOKENS.text);
    setVar(target, '--ng-shell-focus', LOGIN_TOKENS.placeholder);
    setVar(target, '--ng-shell-search-bg', LOGIN_TOKENS.wash);
    applyPrimaryVars(DEFAULT_PRIMARY, DEFAULT_PRIMARY_FG, target);
    applyBrandLogoPack('light', target);
    return { ok: true };
  }
  if (preset === 'STANDARD') {
    // Sample Standard: dark nav + green active (login accent) — NG-756-PX2
    setVar(target, '--ng-shell-sidebar', LOGIN_TOKENS.aside);
    setVar(target, '--ng-shell-header', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-bg', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-fg', LOGIN_TOKENS.asideFg);
    setVar(target, '--ng-shell-header-fg', LOGIN_TOKENS.muted);
    setVar(target, '--ng-shell-muted', LOGIN_TOKENS.asideMuted);
    setVar(target, '--ng-shell-border', LOGIN_TOKENS.asideBorder);
    setVar(target, '--ng-shell-hover', LOGIN_TOKENS.asideItemBg);
    setVar(target, '--ng-shell-selected', LOGIN_TOKENS.accent);
    setVar(target, '--ng-shell-selected-fg', LOGIN_TOKENS.asideFg);
    setVar(target, '--ng-shell-focus', LOGIN_TOKENS.accent);
    setVar(target, '--ng-shell-search-bg', LOGIN_TOKENS.card);
    applyPrimaryVars(DEFAULT_PRIMARY, DEFAULT_PRIMARY_FG, target);
    applyBrandLogoPack('default', target);
    return { ok: true };
  }
  const derived = deriveCustom(custom || { sidebar: LOGIN_TOKENS.wash, header: LOGIN_TOKENS.card, background: LOGIN_TOKENS.card });
  if (!derived.ok) return { ok: false, message: derived.message };
  const d = derived.derived;
  setVar(target, '--ng-shell-sidebar', d.sidebar);
  // Header stays light wash when page is light (admin/user Topbar parity); dark page → accessible header from page.
  const headerSurface = relativeIsLight(d.background) ? LOGIN_TOKENS.wash : d.background;
  const headerFg = resolveAccessibleFg(headerSurface, relativeIsLight(headerSurface) ? LOGIN_TOKENS.muted : null);
  setVar(target, '--ng-shell-header', headerSurface);
  setVar(target, '--ng-shell-bg', d.background);
  setVar(target, '--ng-shell-fg', d.sidebarFg);
  setVar(target, '--ng-shell-header-fg', headerFg?.fg || d.headerFg);
  setVar(target, '--ng-shell-muted', d.muted);
  setVar(target, '--ng-shell-border', d.border);
  setVar(target, '--ng-shell-hover', d.sidebarHover);
  setVar(target, '--ng-shell-selected', d.sidebarSelected);
  setVar(target, '--ng-shell-selected-fg', d.selectedFgResolved);
  setVar(target, '--ng-shell-focus', LOGIN_TOKENS.placeholder);
  setVar(target, '--ng-shell-search-bg', headerSurface);
  applyPrimaryVars(d.primaryResolved, d.primaryFgResolved, target);
  applyContentFgFromBackground(d.background, target);
  applyBrandLogoPack(relativeIsLight(d.sidebar) ? 'light' : 'default', target);
  return { ok: true };
}

/** Apply sample Configure layout shell (personal, immediate). */
export function applyConfigureLayoutShell(
  prefs: ConfigureLayoutShell,
  target: HTMLElement = document.documentElement,
): { ok: boolean; message?: string } {
  if (prefs.mode === 'light') {
    applyOrgShellVars('LIGHT', null, target);
    applyPersonalSurfaceTheme('light', target);
    applyPrimaryVars(
      prefs.primaryButton || DEFAULT_PRIMARY,
      resolveAccessibleFg(prefs.primaryButton || DEFAULT_PRIMARY, prefs.primaryButtonText || DEFAULT_PRIMARY_FG)?.fg
        || DEFAULT_PRIMARY_FG,
      target,
    );
    target.setAttribute('data-layout-density', prefs.density || 'comfortable');
    return { ok: true };
  }
  if (prefs.mode === 'standard') {
    applyOrgShellVars('STANDARD', null, target);
    applyPersonalSurfaceTheme('light', target);
    // Keep Standard content light (sample) even after surface theme
    setVar(target, '--ng-shell-bg', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-header', LOGIN_TOKENS.wash);
    setVar(target, '--ng-shell-header-fg', LOGIN_TOKENS.muted);
    setVar(target, '--ng-surface-canvas', LOGIN_TOKENS.wash);
    setVar(target, '--ng-surface-panel', LOGIN_TOKENS.card);
    applyPrimaryVars(
      prefs.primaryButton || DEFAULT_PRIMARY,
      resolveAccessibleFg(prefs.primaryButton || DEFAULT_PRIMARY, prefs.primaryButtonText || DEFAULT_PRIMARY_FG)?.fg
        || DEFAULT_PRIMARY_FG,
      target,
    );
    target.setAttribute('data-layout-density', prefs.density || 'comfortable');
    return { ok: true };
  }
  const custom: CustomColors = {
    sidebar: prefs.sidebarBackground,
    header: relativeIsLight(prefs.pageBackground) ? LOGIN_TOKENS.wash : prefs.pageBackground,
    background: prefs.pageBackground,
    sidebarFg: prefs.sidebarText,
    selected: prefs.accentColor,
    selectedFg: prefs.accentText,
    primary: prefs.primaryButton || DEFAULT_PRIMARY,
    primaryFg: prefs.primaryButtonText || DEFAULT_PRIMARY_FG,
  };
  const result = applyOrgShellVars('CUSTOM', custom, target);
  if (!result.ok) return result;
  // Do not re-apply light personal theme (would force black --ng-fg on dark page).
  setVar(target, '--ng-shell-bg', prefs.pageBackground);
  setVar(target, '--ng-shell-selected', prefs.accentColor);
  const selectedFg = resolveAccessibleFg(prefs.accentColor, prefs.accentText);
  if (selectedFg) setVar(target, '--ng-shell-selected-fg', selectedFg.fg);
  const sideFg = resolveAccessibleFg(prefs.sidebarBackground, prefs.sidebarText);
  if (sideFg) setVar(target, '--ng-shell-fg', sideFg.fg);
  applyContentFgFromBackground(prefs.pageBackground, target);
  target.setAttribute('data-layout-density', prefs.density || 'comfortable');
  return { ok: true };
}

/** Personal Light / Dark semantic surfaces (NGF-094). */
export function applyPersonalSurfaceTheme(mode: 'light' | 'dark', target: HTMLElement = document.documentElement) {
  if (mode === 'light') {
    setVar(target, '--ng-surface-canvas', LOGIN_TOKENS.wash);
    setVar(target, '--ng-surface-panel', LOGIN_TOKENS.card);
    setVar(target, '--ng-surface-chrome', LOGIN_TOKENS.card);
    setVar(target, '--ng-fg', LOGIN_TOKENS.text);
    setVar(target, '--ng-fg-muted', LOGIN_TOKENS.muted);
    setVar(target, '--ng-border', LOGIN_TOKENS.border);
    setVar(target, '--ng-hover', LOGIN_TOKENS.selectedLight);
    setVar(target, '--ng-selected', LOGIN_TOKENS.selectedLight);
    setVar(target, '--ng-focus', LOGIN_TOKENS.placeholder);
    target.setAttribute('data-theme', 'light');
    target.style.colorScheme = 'light';
    // Light personal surface keeps prior shell brand pack (org / configure set it).
    return;
  }
  setVar(target, '--ng-surface-canvas', DARK.canvas);
  setVar(target, '--ng-surface-panel', DARK.panel);
  setVar(target, '--ng-surface-chrome', DARK.chrome);
  setVar(target, '--ng-fg', DARK.fg);
  setVar(target, '--ng-fg-muted', DARK.muted);
  setVar(target, '--ng-border', DARK.border);
  setVar(target, '--ng-hover', DARK.hover);
  setVar(target, '--ng-selected', DARK.selected);
  setVar(target, '--ng-focus', DARK.focus);
  // Mobile app bar / sticky toolbars read shell-header — keep in lockstep with chrome (NG-756-PX Ph4)
  setVar(target, '--ng-shell-header', DARK.chrome);
  setVar(target, '--ng-shell-header-fg', DARK.fg);
  setVar(target, '--ng-shell-bg', DARK.canvas);
  setVar(target, '--ng-shell-search-bg', DARK.panel);
  setVar(target, '--ng-shell-border', DARK.border);
  target.setAttribute('data-theme', 'dark');
  target.style.colorScheme = 'dark';
  applyBrandLogoPack('default', target);
}
