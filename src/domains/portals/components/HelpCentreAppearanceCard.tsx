import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import SettingsLogoTile from '../../../shared/components/settings/SettingsLogoTile';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import { accents, type HelpCentrePayload, type HelpCentreSettings } from '../api/management';
import HelpCentrePresentation from '../public/HelpCentrePresentation';
import HelpCentreEditableValue, { helpCentreInputStyle } from './HelpCentreEditableValue';
import HelpCentreLogoModal from './HelpCentreLogoModal';

const cardHeaderStyle: React.CSSProperties = { padding: '16px 16px 0' };
const cardTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: 'var(--ng-fg, #111827)', marginBottom: 4 };
const cardSubtitleStyle: React.CSSProperties = { fontSize: 13, color: 'var(--ng-fg-muted, #667085)', lineHeight: 1.5 };
const cardBodyStyle: React.CSSProperties = { padding: 16 };
const columnLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

const accentLabel = (accent: string, colour: string) => {
  if (accent === 'custom') return colour;
  if (accent === 'system') return 'Use Look and Feel';
  return accent.charAt(0).toUpperCase() + accent.slice(1);
};

type Props = {
  payload: HelpCentrePayload;
  draft: HelpCentreSettings;
  logoSrc: string | null;
  busy: boolean;
  viewport: 'desktop' | 'phone';
  setViewport: (value: 'desktop' | 'phone') => void;
  onSaveSettings: (settings: Partial<HelpCentreSettings>) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
};

export default function HelpCentreAppearanceCard({
  payload,
  draft,
  logoSrc,
  busy,
  viewport,
  setViewport,
  onSaveSettings,
  onUpload,
  onRemove,
}: Props) {
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const stacked = !useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const isReadOnly = !payload.canEdit;
  const customLogo = draft.logoMode === 'custom' && payload.preview.hasLogo;

  return (
    <>
      <SettingsCardShell style={{ marginBottom: 18 }}>
        <div style={cardHeaderStyle}>
          <div style={cardTitleStyle}>Appearance</div>
          <div style={cardSubtitleStyle}>Logo, welcome text and accent used by the Help Centre. Look and Feel stays the default accent until you override it.</div>
        </div>
        <div style={cardBodyStyle}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: stacked ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 2fr)',
              gap: 20,
              alignItems: 'start',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={columnLabelStyle}>Logo</div>
              <p style={{ fontSize: 12, color: '#667085', margin: '0 0 8px', lineHeight: 1.45 }}>
                {customLogo ? 'This logo is used only by the Help Centre.' : 'The Help Centre currently inherits the instance login logo.'}
              </p>
              <SettingsLogoTile
                src={logoSrc}
                alt="Help Centre logo"
                isReadOnly={isReadOnly}
                onChange={() => setLogoModalOpen(true)}
              />
            </div>
            <div style={{ minWidth: 0 }}>
              <HelpCentreEditableValue
                label="Welcome message"
                description="Shown to visitors on the Help Centre homepage. Leave empty to use the default greeting."
                display={draft.welcome.trim() ? draft.welcome : 'NONE'}
                isReadOnly={isReadOnly}
                disabled={busy}
                editLabel="Edit welcome message"
                initialValue={draft.welcome}
                onSave={(welcome) => onSaveSettings({ welcome })}
              >
                {({ value, setValue }) => (
                  <textarea
                    aria-label="Welcome message"
                    maxLength={240}
                    rows={4}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })}
                    autoFocus
                  />
                )}
              </HelpCentreEditableValue>
              <HelpCentreEditableValue
                label="Browse documentation description"
                description="Shown below the card title. Leave empty to restore the default."
                display={draft.documentationDescription.trim() ? draft.documentationDescription : 'NONE'}
                isReadOnly={isReadOnly}
                disabled={busy}
                editLabel="Edit browse documentation description"
                initialValue={draft.documentationDescription}
                onSave={(welcome) => onSaveSettings({ documentationDescription: welcome })}
              >
                {({ value, setValue }) => (
                  <textarea
                    aria-label="Browse documentation description"
                    maxLength={240}
                    rows={4}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })}
                    autoFocus
                  />
                )}
              </HelpCentreEditableValue>
              <HelpCentreEditableValue
                label="Get support description"
                description="Shown below the card title. Leave empty to restore the default."
                display={draft.supportDescription.trim() ? draft.supportDescription : 'NONE'}
                isReadOnly={isReadOnly}
                disabled={busy}
                editLabel="Edit get support description"
                initialValue={draft.supportDescription}
                onSave={(welcome) => onSaveSettings({ supportDescription: welcome })}
              >
                {({ value, setValue }) => (
                  <textarea
                    aria-label="Get support description"
                    maxLength={240}
                    rows={4}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })}
                    autoFocus
                  />
                )}
              </HelpCentreEditableValue>
              <HelpCentreEditableValue
                label="Accent"
                description="Colour used for Help Centre headings and links."
                display={accentLabel(draft.accent, draft.colour)}
                isReadOnly={isReadOnly}
                disabled={busy}
                editLabel="Edit accent"
                initialValue={draft.accent}
                onSave={(accent) => onSaveSettings({ accent })}
              >
                {({ value, setValue }) => (
                  <select
                    aria-label="Accent"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    style={helpCentreInputStyle({ width: '100%', maxWidth: '100%', flex: 'none' })}
                    autoFocus
                  >
                    {Object.keys(accents).map((id) => (
                      <option key={id} value={id}>{id === 'system' ? 'Use Look and Feel' : id.charAt(0).toUpperCase() + id.slice(1)}</option>
                    ))}
                  </select>
                )}
              </HelpCentreEditableValue>
              {draft.accent === 'custom' ? (
                <HelpCentreEditableValue
                  label="Custom colour"
                  description="Hex colour used when the accent is custom."
                  display={draft.colour}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit custom colour"
                  initialValue={draft.colour}
                  onSave={(colour) => onSaveSettings({ colour })}
                >
                  {({ value, setValue }) => (
                    <input type="color" value={value} onChange={(event) => setValue(event.target.value)} aria-label="Custom colour" />
                  )}
                </HelpCentreEditableValue>
              ) : null}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={columnLabelStyle}>Visitor preview</div>
              <div style={{ marginBottom: 12 }}>
                <SegmentedTabs<'desktop' | 'phone'>
                  aria-label="Visitor preview viewport"
                  showCounts={false}
                  value={viewport}
                  onChange={setViewport}
                  items={[
                    { value: 'desktop', label: 'Desktop', icon: Monitor },
                    { value: 'phone', label: 'Phone', icon: Smartphone },
                  ]}
                />
              </div>
              <HelpCentrePresentation
                applicationName={payload.preview.applicationName}
                welcome={draft.welcome}
                accent={draft.accent}
                colour={draft.colour}
                logoSrc={logoSrc}
                documentationEnabled={draft.documentationEnabled}
                supportEnabled={draft.supportEnabled}
                documentationModules={draft.documentationModules}
                supportModules={draft.supportModules}
                viewport={viewport}
              />
            </div>
          </div>
        </div>
      </SettingsCardShell>
      <HelpCentreLogoModal
        open={logoModalOpen}
        currentLogo={logoSrc}
        hasCustomLogo={customLogo}
        isReadOnly={isReadOnly}
        busy={busy}
        onClose={() => setLogoModalOpen(false)}
        onUpload={onUpload}
        onDelete={onRemove}
      />
    </>
  );
}
