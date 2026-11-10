import { useMemo, useState } from 'react';
import type { AppearancePreset } from '../../../shared/theme/loginTokens';
import { LOGIN_TOKENS } from '../../../shared/theme/loginTokens';
import { applyOrgShellVars, deriveCustom, type CustomColors } from '../../../shared/theme/shellVars';
import {
  cardBodyStyle,
  cardHeaderStyle,
  cardShellStyle,
  cardSubtitleStyle,
  cardTitleStyle,
} from './settings/settingsCardStyles';
import {
  AppearanceCustomStylePanel,
  AppearanceModeCards,
  LIGHT_SHELL_PALETTE,
  STANDARD_SHELL_PALETTE,
  type AppearanceDensity,
  type AppearanceModeId,
  type AppearanceShellPalette,
} from './appearance/AppearanceModeCards';

export type AppearanceSnapshot = {
  appearancePreset: AppearancePreset;
  appearanceCustomSidebar: string | null;
  appearanceCustomHeader: string | null;
  appearanceCustomBackground: string | null;
  appearanceCustomSidebarFg: string | null;
  appearanceCustomSelected: string | null;
  appearanceCustomSelectedFg: string | null;
  appearanceCustomPrimary: string | null;
  appearanceCustomPrimaryFg: string | null;
  appearanceDensity: AppearanceDensity | null;
  updatedAt: string | null;
};

type Props = {
  initial: AppearanceSnapshot;
  isReadOnly: boolean;
  onSaved: (next: AppearanceSnapshot) => void;
};

function presetToMode(preset: AppearancePreset): AppearanceModeId {
  if (preset === 'STANDARD') return 'standard';
  if (preset === 'CUSTOM') return 'custom';
  return 'light';
}

function modeToPreset(mode: AppearanceModeId): AppearancePreset {
  if (mode === 'standard') return 'STANDARD';
  if (mode === 'custom') return 'CUSTOM';
  return 'LIGHT';
}

function paletteToCustom(p: AppearanceShellPalette): CustomColors {
  return {
    sidebar: p.sidebarBackground,
    header: p.pageBackground,
    background: p.pageBackground,
    sidebarFg: p.sidebarText,
    selected: p.accentColor,
    selectedFg: p.accentText,
    primary: p.primaryButton,
    primaryFg: p.primaryButtonText,
  };
}

function snapshotToPalette(initial: AppearanceSnapshot): AppearanceShellPalette {
  if (initial.appearancePreset === 'STANDARD') return { ...STANDARD_SHELL_PALETTE };
  if (initial.appearancePreset === 'LIGHT') return { ...LIGHT_SHELL_PALETTE };
  return {
    sidebarBackground: initial.appearanceCustomSidebar || LIGHT_SHELL_PALETTE.sidebarBackground,
    sidebarText: initial.appearanceCustomSidebarFg || LIGHT_SHELL_PALETTE.sidebarText,
    accentColor: initial.appearanceCustomSelected || LOGIN_TOKENS.accent,
    accentText: initial.appearanceCustomSelectedFg || '#ffffff',
    pageBackground: initial.appearanceCustomBackground || LIGHT_SHELL_PALETTE.pageBackground,
    density: initial.appearanceDensity === 'compact' ? 'compact' : 'comfortable',
    primaryButton: initial.appearanceCustomPrimary || LIGHT_SHELL_PALETTE.primaryButton,
    primaryButtonText: initial.appearanceCustomPrimaryFg || LIGHT_SHELL_PALETTE.primaryButtonText,
  };
}

export default function AppearanceSettingsCard({ initial, isReadOnly, onSaved }: Props) {
  const [preset, setPreset] = useState<AppearancePreset>(initial.appearancePreset || 'LIGHT');
  const [palette, setPalette] = useState<AppearanceShellPalette>(() => snapshotToPalette(initial));
  const [savedPalette, setSavedPalette] = useState<AppearanceShellPalette | null>(
    initial.appearancePreset === 'CUSTOM' ? snapshotToPalette(initial) : null,
  );
  const [updatedAt, setUpdatedAt] = useState(initial.updatedAt);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [visitedCustom, setVisitedCustom] = useState(initial.appearancePreset === 'CUSTOM');

  const custom = useMemo(() => paletteToCustom(palette), [palette]);
  const contrast = useMemo(() => deriveCustom(custom), [custom]);

  const applyPreview = (nextPreset: AppearancePreset, nextPalette: AppearanceShellPalette) => {
    if (nextPreset === 'CUSTOM') {
      applyOrgShellVars('CUSTOM', paletteToCustom(nextPalette));
      document.documentElement.setAttribute('data-layout-density', nextPalette.density);
      return;
    }
    applyOrgShellVars(nextPreset, null);
    document.documentElement.setAttribute('data-layout-density', 'comfortable');
  };

  const onModeSelect = (mode: AppearanceModeId) => {
    if (isReadOnly) return;
    const nextPreset = modeToPreset(mode);
    if (mode === 'custom') {
      const use = !visitedCustom
        ? preset === 'STANDARD'
          ? { ...STANDARD_SHELL_PALETTE }
          : { ...LIGHT_SHELL_PALETTE }
        : savedPalette || palette;
      const nextPalette: AppearanceShellPalette = {
        sidebarBackground: use.sidebarBackground,
        sidebarText: use.sidebarText,
        accentColor: use.accentColor,
        accentText: use.accentText,
        pageBackground: use.pageBackground,
        density: use.density,
        primaryButton: use.primaryButton,
        primaryButtonText: use.primaryButtonText,
      };
      setVisitedCustom(true);
      setPalette(nextPalette);
      setPreset('CUSTOM');
      applyPreview('CUSTOM', nextPalette);
      return;
    }
    const nextPalette = mode === 'standard' ? { ...STANDARD_SHELL_PALETTE } : { ...LIGHT_SHELL_PALETTE };
    setPreset(nextPreset);
    setPalette(nextPalette);
    applyPreview(nextPreset, nextPalette);
  };

  const updateCustom = (patch: Partial<AppearanceShellPalette>) => {
    if (isReadOnly) return;
    const next = { ...palette, ...patch };
    setPalette(next);
    setPreset('CUSTOM');
    applyPreview('CUSTOM', next);
  };

  const cancel = () => {
    const nextPreset = initial.appearancePreset || 'LIGHT';
    const nextPalette = snapshotToPalette(initial);
    setPreset(nextPreset);
    setPalette(nextPalette);
    setError(null);
    applyPreview(nextPreset, nextPalette);
  };

  const save = async () => {
    if (isReadOnly) return;
    if (preset === 'CUSTOM' && !contrast.ok) {
      setError(contrast.message);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL as string;
      const res = await fetch(`${apiBase()}/api/system/settings/appearance`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appearancePreset: preset,
          appearanceCustomSidebar: preset === 'CUSTOM' ? palette.sidebarBackground : null,
          appearanceCustomHeader: preset === 'CUSTOM' ? palette.pageBackground : null,
          appearanceCustomBackground: preset === 'CUSTOM' ? palette.pageBackground : null,
          appearanceCustomSidebarFg: preset === 'CUSTOM' ? palette.sidebarText : null,
          appearanceCustomSelected: preset === 'CUSTOM' ? palette.accentColor : null,
          appearanceCustomSelectedFg: preset === 'CUSTOM' ? palette.accentText : null,
          appearanceCustomPrimary: preset === 'CUSTOM' ? palette.primaryButton : null,
          appearanceCustomPrimaryFg: preset === 'CUSTOM' ? palette.primaryButtonText : null,
          appearanceDensity: preset === 'CUSTOM' ? palette.density : null,
          expectedUpdatedAt: updatedAt,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setError(data.message || 'Conflict — reload settings');
        if (data.updatedAt) setUpdatedAt(data.updatedAt);
        return;
      }
      if (!res.ok) {
        setError(data.message || 'Failed to save appearance');
        return;
      }
      const next: AppearanceSnapshot = {
        appearancePreset: data.appearancePreset,
        appearanceCustomSidebar: data.appearanceCustomSidebar,
        appearanceCustomHeader: data.appearanceCustomHeader,
        appearanceCustomBackground: data.appearanceCustomBackground,
        appearanceCustomSidebarFg: data.appearanceCustomSidebarFg ?? null,
        appearanceCustomSelected: data.appearanceCustomSelected ?? null,
        appearanceCustomSelectedFg: data.appearanceCustomSelectedFg ?? null,
        appearanceCustomPrimary: data.appearanceCustomPrimary ?? null,
        appearanceCustomPrimaryFg: data.appearanceCustomPrimaryFg ?? null,
        appearanceDensity: data.appearanceDensity === 'compact' ? 'compact' : data.appearanceDensity === 'comfortable' ? 'comfortable' : null,
        updatedAt: data.updatedAt,
      };
      setUpdatedAt(next.updatedAt);
      if (preset === 'CUSTOM') setSavedPalette(palette);
      onSaved(next);
      applyPreview(next.appearancePreset, snapshotToPalette(next));
    } catch {
      setError('Network error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={cardShellStyle}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Appearance</div>
        <div style={cardSubtitleStyle}>
          Organisation shell style. Preview updates immediately; Save publishes for everyone who follows the organisation.
        </div>
      </div>
      <div style={cardBodyStyle}>
        <AppearanceModeCards
          selected={presetToMode(preset)}
          customPalette={palette}
          onSelect={onModeSelect}
          disabled={isReadOnly}
        />

        {preset === 'CUSTOM' ? (
          <AppearanceCustomStylePanel
            palette={palette}
            disabled={isReadOnly}
            onChange={updateCustom}
            onReset={() => {
              const reset = { ...LIGHT_SHELL_PALETTE };
              setPalette(reset);
              applyPreview('CUSTOM', reset);
            }}
          />
        ) : null}

        {preset === 'CUSTOM' && !contrast.ok ? (
          <p style={{ color: '#B42318', fontSize: 13, marginTop: 12 }}>{contrast.message}</p>
        ) : null}
        {error ? <p style={{ color: '#B42318', fontSize: 13, marginTop: 12 }}>{error}</p> : null}

        {!isReadOnly ? (
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || (preset === 'CUSTOM' && !contrast.ok)}
              style={primaryBtn}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={cancel} style={ghostBtn}>
              Cancel
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const primaryBtn: React.CSSProperties = {
  border: 'none',
  borderRadius: 8,
  padding: '8px 14px',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  fontWeight: 600,
  cursor: 'pointer',
};
const ghostBtn: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: '8px 14px',
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
};
