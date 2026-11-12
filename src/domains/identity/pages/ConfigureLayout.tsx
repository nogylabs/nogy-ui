import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import { usePreferences } from '../../../shared/lib/usePreferences';
import {
  applyConfigureLayoutShell,
  DEFAULT_CONFIGURE_LAYOUT,
  STANDARD_CONFIGURE_LAYOUT,
  type ConfigureLayoutShell,
} from '../../../shared/theme/shellVars';
import {
  AppearanceCustomStylePanel,
  AppearanceModeCards,
  LIGHT_SHELL_PALETTE,
  type AppearanceModeId,
  type AppearanceShellPalette,
} from '../components/appearance/AppearanceModeCards';

function preferencesForMode(mode: AppearanceModeId, current: ConfigureLayoutShell): ConfigureLayoutShell {
  if (mode === 'light') return { ...DEFAULT_CONFIGURE_LAYOUT };
  if (mode === 'standard') return { ...STANDARD_CONFIGURE_LAYOUT };
  return { ...current, mode: 'custom' };
}

function readInitial(preferences: unknown): ConfigureLayoutShell {
  const cfg = (preferences as any)?.layout?.configure as ConfigureLayoutShell | undefined;
  if (cfg?.mode) return { ...DEFAULT_CONFIGURE_LAYOUT, ...cfg };
  return { ...DEFAULT_CONFIGURE_LAYOUT };
}

function toPalette(prefs: ConfigureLayoutShell): AppearanceShellPalette {
  return {
    sidebarBackground: prefs.sidebarBackground,
    sidebarText: prefs.sidebarText,
    accentColor: prefs.accentColor,
    accentText: prefs.accentText,
    pageBackground: prefs.pageBackground,
    density: prefs.density,
    primaryButton: prefs.primaryButton || LIGHT_SHELL_PALETTE.primaryButton,
    primaryButtonText: prefs.primaryButtonText || LIGHT_SHELL_PALETTE.primaryButtonText,
  };
}

export default function ConfigureLayout() {
  const navigate = useNavigate();
  const { preferences, setNamespace } = usePreferences();
  const [layoutPrefs, setLayoutPrefs] = useState<ConfigureLayoutShell>(() => readInitial(preferences));

  useEffect(() => {
    const cfg = (preferences as any)?.layout?.configure as ConfigureLayoutShell | undefined;
    if (cfg?.mode) setLayoutPrefs({ ...DEFAULT_CONFIGURE_LAYOUT, ...cfg });
  }, [preferences]);

  // Visiting this page means personal Custom appearance (NG-756-PX11).
  useEffect(() => {
    const mode = (preferences as any)?.appearance?.mode;
    if (mode !== 'CUSTOM') {
      void setNamespace('appearance', { version: 1, mode: 'CUSTOM' }, { source: 'user' });
    }
    // Only on mount / when appearance flips away from CUSTOM.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apply = (next: ConfigureLayoutShell) => {
    setLayoutPrefs(next);
    applyConfigureLayoutShell(next);
    void setNamespace(
      'layout',
      {
        version: 1,
        sidebarCollapsed: (preferences as any)?.layout?.sidebarCollapsed ?? false,
        configure: next,
      },
      { source: 'user' },
    );
    void setNamespace('appearance', { version: 1, mode: 'CUSTOM' }, { source: 'user' });
  };

  const selectMode = (mode: AppearanceModeId) => {
    apply(preferencesForMode(mode, layoutPrefs));
  };

  const updateCustom = (patch: Partial<AppearanceShellPalette>) => {
    apply({ ...layoutPrefs, ...patch, mode: 'custom' });
  };

  return (
    <div style={pageStyle}>
      <div style={innerStyle}>
        <header style={headerStyle}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={titleStyle}>Configure layout</h1>
            <p style={subtitleStyle}>
              Personal layout for your account. Changes apply immediately and save to your preferences.
            </p>
          </div>
          <ActionButton
            text="Back"
            icon={ArrowLeft}
            color="gray"
            onClick={() => navigate('/account')}
          />
        </header>

        <section>
          <div style={{ marginBottom: 16 }}>
            <h2 style={sectionTitleStyle}>Appearance</h2>
            <p style={sectionHintStyle}>Select a starting style for the application shell.</p>
          </div>
          <AppearanceModeCards
            selected={layoutPrefs.mode}
            customPalette={toPalette(layoutPrefs)}
            onSelect={selectMode}
          />
        </section>

        {layoutPrefs.mode === 'custom' ? (
          <AppearanceCustomStylePanel
            palette={toPalette(layoutPrefs)}
            onChange={updateCustom}
            onReset={() => apply({ ...LIGHT_SHELL_PALETTE, mode: 'custom' })}
          />
        ) : null}

        <div style={autoSaveHintStyle}>
          <Check size={16} color="#16a34a" />
          Your selection is saved automatically.
        </div>
      </div>
    </div>
  );
}

const pageStyle: CSSProperties = {
  minHeight: '100%',
  background: 'var(--ng-shell-bg, var(--ng-surface-canvas, #f6f7f9))',
  color: 'var(--ng-fg, #111827)',
};

const innerStyle: CSSProperties = {
  maxWidth: 1100,
  margin: '0 auto',
  padding: '32px 24px 48px',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 16,
  marginBottom: 32,
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: 30,
  fontWeight: 600,
  letterSpacing: '-0.03em',
  color: '#030213',
};

const subtitleStyle: CSSProperties = {
  margin: '8px 0 0',
  maxWidth: 640,
  fontSize: 14,
  lineHeight: 1.6,
  color: '#717182',
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  fontWeight: 600,
  color: '#30303d',
};

const sectionHintStyle: CSSProperties = {
  margin: '4px 0 0',
  fontSize: 13,
  color: '#858591',
};

const autoSaveHintStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginTop: 24,
  fontSize: 12,
  color: '#717182',
};
