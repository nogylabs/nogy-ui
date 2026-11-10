import { useEffect, useState, type CSSProperties, type ComponentType } from 'react';
import { Check, MoonStar, Palette, RotateCcw, Sun } from 'lucide-react';

export type AppearanceModeId = 'light' | 'standard' | 'custom';
export type AppearanceDensity = 'comfortable' | 'compact';

export type AppearanceShellPalette = {
  sidebarBackground: string;
  sidebarText: string;
  accentColor: string;
  accentText: string;
  pageBackground: string;
  density: AppearanceDensity;
  primaryButton: string;
  primaryButtonText: string;
};

export const LIGHT_SHELL_PALETTE: AppearanceShellPalette = {
  sidebarBackground: '#f8fafc',
  sidebarText: '#171717',
  accentColor: '#e9ebef',
  accentText: '#030213',
  pageBackground: '#ffffff',
  density: 'comfortable',
  primaryButton: '#111827',
  primaryButtonText: '#ffffff',
};

export const STANDARD_SHELL_PALETTE: AppearanceShellPalette = {
  sidebarBackground: '#030213',
  sidebarText: '#ffffff',
  accentColor: '#16834a',
  accentText: '#ffffff',
  pageBackground: '#ffffff',
  density: 'comfortable',
  primaryButton: '#111827',
  primaryButtonText: '#ffffff',
};

const MODE_META: Array<{
  id: AppearanceModeId;
  title: string;
  description: string;
  icon: ComponentType<{ size?: number }>;
}> = [
  {
    id: 'light',
    title: 'Light',
    description: 'The current NoGira layout with neutral surfaces and a light navigation.',
    icon: Sun,
  },
  {
    id: 'standard',
    title: 'Standard',
    description: 'Dark NoGira navigation, white content surfaces and green active menus.',
    icon: MoonStar,
  },
  {
    id: 'custom',
    title: 'Custom',
    description: 'Choose the navigation, accent and workspace colors that suit your team.',
    icon: Palette,
  },
];

type ModeCardsProps = {
  selected: AppearanceModeId;
  customPalette: AppearanceShellPalette;
  onSelect: (mode: AppearanceModeId) => void;
  disabled?: boolean;
};

export function AppearanceModeCards({ selected, customPalette, onSelect, disabled }: ModeCardsProps) {
  return (
    <div style={cardGridStyle} role="listbox" aria-label="Appearance">
      {MODE_META.map((mode) => (
        <ModeCard
          key={mode.id}
          mode={mode}
          selected={selected === mode.id}
          customPalette={customPalette}
          onSelect={() => onSelect(mode.id)}
          disabled={disabled}
        />
      ))}
    </div>
  );
}

type CustomPanelProps = {
  palette: AppearanceShellPalette;
  onChange: (patch: Partial<AppearanceShellPalette>) => void;
  onReset: () => void;
  disabled?: boolean;
  showLivePreview?: boolean;
};

export function AppearanceCustomStylePanel({
  palette,
  onChange,
  onReset,
  disabled,
  showLivePreview = true,
}: CustomPanelProps) {
  return (
    <section style={customPanelStyle}>
      <div style={customHeaderStyle}>
        <h2 style={sectionTitleStyle}>Custom style</h2>
        <p style={sectionHintStyle}>Fine-tune the application shell. Content colors remain accessible.</p>
      </div>
      <div style={customBodyStyle}>
        <div style={colorGridStyle}>
          <ColorControl
            label="Sidebar background"
            value={palette.sidebarBackground}
            disabled={disabled}
            onChange={(sidebarBackground) => onChange({ sidebarBackground })}
          />
          <ColorControl
            label="Sidebar text"
            value={palette.sidebarText}
            disabled={disabled}
            onChange={(sidebarText) => onChange({ sidebarText })}
          />
          <ColorControl
            label="Active menu"
            value={palette.accentColor}
            disabled={disabled}
            onChange={(accentColor) => onChange({ accentColor })}
          />
          <ColorControl
            label="Active menu text"
            value={palette.accentText}
            disabled={disabled}
            onChange={(accentText) => onChange({ accentText })}
          />
          <ColorControl
            label="Page background"
            value={palette.pageBackground}
            disabled={disabled}
            onChange={(pageBackground) => onChange({ pageBackground })}
          />
          <ColorControl
            label="Primary button"
            value={palette.primaryButton}
            disabled={disabled}
            onChange={(primaryButton) => onChange({ primaryButton })}
          />
          <ColorControl
            label="Primary button text"
            value={palette.primaryButtonText}
            disabled={disabled}
            onChange={(primaryButtonText) => onChange({ primaryButtonText })}
          />
          <div>
            <label style={labelStyle}>Navigation density</label>
            <div style={densityWrapStyle}>
              {(['comfortable', 'compact'] as const).map((density) => (
                <button
                  key={density}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ density })}
                  style={{
                    ...densityBtnStyle,
                    ...(palette.density === density ? densityBtnActiveStyle : null),
                    cursor: disabled ? 'default' : 'pointer',
                    opacity: disabled ? 0.7 : 1,
                  }}
                >
                  {density}
                </button>
              ))}
            </div>
          </div>
          {!disabled ? (
            <button type="button" onClick={onReset} style={resetBtnStyle}>
              <RotateCcw size={16} />
              Reset custom colors
            </button>
          ) : null}
        </div>
        {showLivePreview ? <LayoutPreviewShell preferences={palette} /> : null}
      </div>
    </section>
  );
}

function ModeCard({
  mode,
  selected,
  customPalette,
  onSelect,
  disabled,
}: {
  mode: (typeof MODE_META)[number];
  selected: boolean;
  customPalette: AppearanceShellPalette;
  onSelect: () => void;
  disabled?: boolean;
}) {
  const Icon = mode.icon;
  const palette =
    mode.id === 'light'
      ? { sidebar: '#f8fafc', text: '#30303d', accent: '#e9ebef', page: '#ffffff' }
      : mode.id === 'standard'
        ? { sidebar: '#030213', text: '#ffffff', accent: '#16834a', page: '#ffffff' }
        : {
            sidebar: customPalette.sidebarBackground,
            text: customPalette.sidebarText,
            accent: customPalette.accentColor,
            page: customPalette.pageBackground,
          };

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      onClick={onSelect}
      style={{
        ...modeCardStyle,
        borderColor: selected ? '#030213' : 'rgba(0,0,0,0.07)',
        boxShadow: selected ? '0 0 0 1px #030213' : undefined,
        opacity: disabled ? 0.75 : 1,
        cursor: disabled ? 'default' : 'pointer',
      }}
    >
      <div style={modePreviewWrapStyle}>
        <div style={modePreviewFrameStyle}>
          <div style={{ width: '34%', padding: 8, background: palette.sidebar, color: palette.text }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
              <span
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 4,
                  background: palette.text,
                  color: palette.sidebar,
                  fontSize: 7,
                  fontWeight: 700,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                N
              </span>
              <span style={{ height: 6, width: 36, borderRadius: 99, background: 'currentColor', opacity: 0.6 }} />
            </div>
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                style={{
                  height: 16,
                  borderRadius: 4,
                  marginBottom: 6,
                  background: item === 1 ? palette.accent : 'transparent',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    marginLeft: 8,
                    height: 4,
                    width: 32,
                    borderRadius: 99,
                    background: 'currentColor',
                    opacity: 0.6,
                  }}
                />
              </div>
            ))}
          </div>
          <div style={{ flex: 1, padding: 12, background: palette.page }}>
            <div style={{ height: 8, width: 64, borderRadius: 99, background: 'rgba(3,2,19,0.15)', marginBottom: 12 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <span style={miniCardStyle} />
              <span style={miniCardStyle} />
            </div>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 12, padding: 16 }}>
        <span
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            background: selected ? '#030213' : '#f2f3f5',
            color: selected ? '#fff' : '#555566',
          }}
        >
          <Icon size={16} />
        </span>
        <span style={{ minWidth: 0, textAlign: 'left' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: '#30303d' }}>
            {mode.title}
            {selected ? <Check size={16} color="#16a34a" /> : null}
          </span>
          <span style={{ display: 'block', marginTop: 4, fontSize: 12, lineHeight: 1.45, color: '#858591' }}>
            {mode.description}
          </span>
        </span>
      </div>
    </button>
  );
}

function ColorControl({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState(value.toUpperCase());
  useEffect(() => {
    setDraft(value.toUpperCase());
  }, [value]);

  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <div style={{ ...colorInputWrapStyle, opacity: disabled ? 0.75 : 1 }}>
        <input
          type="color"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 32, height: 28, border: 0, background: 'transparent', padding: 0, cursor: disabled ? 'default' : 'pointer' }}
          aria-label={label}
        />
        <input
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            if (/^#[0-9A-Fa-f]{6}$/.test(next)) onChange(next);
          }}
          onBlur={() => setDraft(value.toUpperCase())}
          style={{
            flex: 1,
            minWidth: 0,
            border: 0,
            background: 'transparent',
            fontSize: 13,
            fontWeight: 500,
            textTransform: 'uppercase',
            color: '#555566',
            outline: 'none',
          }}
          aria-label={`${label} hex value`}
        />
      </div>
    </div>
  );
}

export function LayoutPreviewShell({ preferences }: { preferences: AppearanceShellPalette }) {
  const compact = preferences.density === 'compact';
  return (
    <div style={{ borderRadius: 12, border: '1px solid rgba(0,0,0,0.07)', background: '#f3f4f6', padding: 16 }}>
      <p style={{ margin: '0 0 12px', fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#858591' }}>
        Live preview
      </p>
      <div
        style={{
          display: 'flex',
          height: 250,
          overflow: 'hidden',
          borderRadius: 8,
          border: '1px solid rgba(0,0,0,0.08)',
          background: '#fff',
          boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ width: '38%', padding: 12, background: preferences.sidebarBackground, color: preferences.sidebarText }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 4,
                display: 'grid',
                placeItems: 'center',
                background: 'currentColor',
                color: preferences.sidebarBackground,
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              N
            </span>
            <span style={{ fontSize: 12, fontWeight: 600 }}>NoGira</span>
          </div>
          {['Home', 'My work', 'Forms', 'Layout'].map((label, index) => (
            <div
              key={label}
              style={{
                borderRadius: 6,
                padding: compact ? '4px 8px' : '8px 8px',
                fontSize: 10,
                marginBottom: compact ? 4 : 8,
                background: index === 3 ? preferences.accentColor : 'transparent',
                color: index === 3 ? preferences.accentText : preferences.sidebarText,
              }}
            >
              {label}
            </div>
          ))}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: preferences.pageBackground }}>
          <div
            style={{
              height: 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '0 12px',
              background: '#f6f7f9',
              borderBottom: '1px solid rgba(0,0,0,0.06)',
            }}
          >
            <span
              style={{
                height: 22,
                padding: '0 10px',
                borderRadius: 6,
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: 10,
                fontWeight: 600,
                background: preferences.primaryButton,
                color: preferences.primaryButtonText,
              }}
            >
              Create
            </span>
          </div>
          <div style={{ flex: 1, padding: 16 }}>
            <div style={{ height: 12, width: 80, borderRadius: 99, background: 'rgba(3,2,19,0.15)' }} />
            <div style={{ marginTop: 16, height: 64, borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)', background: '#fff' }} />
            <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ height: 56, borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)', background: '#fff' }} />
              <div style={{ height: 56, borderRadius: 8, border: '1px solid rgba(0,0,0,0.06)', background: '#fff' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const cardGridStyle: CSSProperties = {
  display: 'grid',
  gap: 16,
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
};

const modeCardStyle: CSSProperties = {
  overflow: 'hidden',
  borderRadius: 16,
  border: '1px solid rgba(0,0,0,0.07)',
  background: '#fff',
  padding: 0,
  textAlign: 'left',
  transition: 'transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease',
};

const modePreviewWrapStyle: CSSProperties = {
  height: 160,
  padding: 16,
  background: '#eef0f2',
};

const modePreviewFrameStyle: CSSProperties = {
  display: 'flex',
  height: '100%',
  overflow: 'hidden',
  borderRadius: 8,
  border: '1px solid rgba(0,0,0,0.08)',
  background: '#fff',
  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
};

const miniCardStyle: CSSProperties = {
  height: 40,
  borderRadius: 6,
  border: '1px solid rgba(0,0,0,0.06)',
  background: '#fff',
};

const customPanelStyle: CSSProperties = {
  marginTop: 20,
  overflow: 'hidden',
  borderRadius: 16,
  border: '1px solid rgba(0,0,0,0.07)',
  background: '#fff',
  boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
};

const customHeaderStyle: CSSProperties = {
  padding: '16px 20px',
  borderBottom: '1px solid rgba(0,0,0,0.06)',
};

const customBodyStyle: CSSProperties = {
  display: 'grid',
  gap: 24,
  padding: 20,
  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
};

const colorGridStyle: CSSProperties = {
  display: 'grid',
  gap: 16,
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  alignContent: 'start',
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  fontWeight: 600,
  color: '#30303d',
};

const sectionHintStyle: CSSProperties = {
  margin: '6px 0 0',
  fontSize: 13,
  color: '#858591',
};

const labelStyle: CSSProperties = {
  display: 'block',
  marginBottom: 8,
  fontSize: 13,
  fontWeight: 500,
  color: '#30303d',
};

const colorInputWrapStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  height: 44,
  borderRadius: 8,
  border: '1px solid rgba(0,0,0,0.1)',
  background: '#fff',
  padding: '0 10px',
};

const densityWrapStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 8,
  borderRadius: 8,
  background: '#f3f3f5',
  padding: 4,
};

const densityBtnStyle: CSSProperties = {
  height: 36,
  border: 0,
  borderRadius: 6,
  background: 'transparent',
  color: '#717182',
  fontSize: 13,
  fontWeight: 500,
  textTransform: 'capitalize',
};

const densityBtnActiveStyle: CSSProperties = {
  background: '#fff',
  color: '#030213',
  boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
};

const resetBtnStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  height: 40,
  width: 'fit-content',
  borderRadius: 8,
  border: '1px solid rgba(0,0,0,0.1)',
  padding: '0 16px',
  background: '#fff',
  color: '#30303d',
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  gridColumn: '1 / -1',
};
