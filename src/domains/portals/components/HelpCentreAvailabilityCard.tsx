import { ExternalLink } from 'lucide-react';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import SettingsToggleRow from '../../../shared/components/settings/SettingsToggleRow';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { DETAIL_SPLIT_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import type { HelpCentrePayload } from '../api/management';
import HelpCentreEditableValue, { helpCentreInputStyle } from './HelpCentreEditableValue';

const cardHeaderStyle: React.CSSProperties = { padding: '16px 16px 0' };
const cardTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 700, color: 'var(--ng-fg, #111827)', marginBottom: 4 };
const cardSubtitleStyle: React.CSSProperties = { fontSize: 13, color: 'var(--ng-fg-muted, #667085)', lineHeight: 1.5 };
const cardBodyStyle: React.CSSProperties = { padding: 16 };
const columnLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--ng-fg-muted, #667085)',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

type Patch = Record<string, unknown>;

type Props = {
  payload: HelpCentrePayload;
  busy: boolean;
  onSave: (patch: Patch) => Promise<void>;
};

export default function HelpCentreAvailabilityCard({ payload, busy, onSave }: Props) {
  const stacked = !useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const isReadOnly = !payload.canEdit;
  const { customDomain, allowedCustomDomain, localPreview, helpCentreUrl } = payload;
  const example = localPreview ? 'portal.example.com' : allowedCustomDomain;
  let hint = 'Leave blank to use /help.';
  if (localPreview) {
    hint = 'Local changes are saved for preview only. The Help Centre stays at /help.';
  } else if (customDomain && customDomain !== allowedCustomDomain) {
    hint = 'The saved domain no longer matches this installation. Clear it to keep using /help.';
  } else if (customDomain) {
    hint = payload.enabled
      ? 'The Help Centre uses this domain. Clear the field to restore /help.'
      : 'The domain is saved. Enable the Help Centre to use it.';
  } else if (!allowedCustomDomain) {
    hint = 'This installation uses /help. No public hostname has been assigned.';
  }

  return (
    <SettingsCardShell style={{ marginBottom: 18 }}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Availability</div>
        <div style={cardSubtitleStyle}>Turn the Help Centre and its Documentation and Support areas on or off.</div>
      </div>
      <div style={cardBodyStyle}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: stacked ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr)',
            gap: 24,
            alignItems: 'start',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={columnLabelStyle}>Availability</div>
            <SettingsToggleRow
              title="Enable Help Centre"
              description="When enabled, visitors can open the installation Help Centre."
              enabled={payload.enabled}
              isReadOnly={isReadOnly}
              disabled={busy}
              onToggle={(enabled) => void onSave({ enabled })}
            />
            <SettingsToggleRow
              title="Show Documentation"
              description="When enabled, documentation spaces appear on the Help Centre homepage."
              enabled={payload.settings.documentationEnabled}
              isReadOnly={isReadOnly}
              disabled={busy}
              onToggle={(documentationEnabled) => void onSave({ settings: { ...payload.settings, documentationEnabled } })}
            />
            <SettingsToggleRow
              title="Show Support"
              description="When enabled, service desks appear on the Help Centre homepage."
              enabled={payload.settings.supportEnabled}
              isReadOnly={isReadOnly}
              disabled={busy}
              onToggle={(supportEnabled) => void onSave({ settings: { ...payload.settings, supportEnabled } })}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={columnLabelStyle}>Public address</div>
            {(localPreview || payload.customDomainEnabled) && <HelpCentreEditableValue
              label="Custom domain"
              description={example ? `Enter a hostname like ${example} without https:// or a path. ${hint}` : hint}
              display={customDomain || 'Not set'}
              isReadOnly={isReadOnly || (!example && !customDomain)}
              disabled={busy}
              editLabel="Edit custom domain"
              initialValue={customDomain ?? ''}
              onSave={(value) => onSave({ customDomain: value.trim() || null })}
            >
              {({ value, setValue, descriptionId, error }) => (
                <input
                  aria-label="Custom domain"
                  aria-describedby={descriptionId}
                  aria-invalid={Boolean(error)}
                  autoFocus
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={busy}
                  value={value}
                  placeholder={example ?? undefined}
                  onChange={(event) => setValue(event.target.value)}
                  style={helpCentreInputStyle({ width: '100%', maxWidth: '100%', flex: 'none' })}
                />
              )}
            </HelpCentreEditableValue>}
            <div style={columnLabelStyle}>Help Centre URL</div>
            <a
              href={helpCentreUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--ng-fg)', overflowWrap: 'anywhere', fontSize: 14 }}
            >
              {helpCentreUrl} <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </SettingsCardShell>
  );
}
