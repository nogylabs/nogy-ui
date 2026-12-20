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
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

const splitHosts = (input: string) => input.split(/[\s,]+/).filter(Boolean);
const listDisplay = (values: string[]) => (values.length ? values.join('\n') : 'NONE');
const textDisplay = (value: string | null | undefined) => (value && value.trim() ? value : 'NONE');

type Patch = Record<string, unknown>;

type Props = {
  payload: HelpCentrePayload;
  busy: boolean;
  onSave: (patch: Patch) => Promise<void>;
};

export default function HelpCentreAvailabilityCard({ payload, busy, onSave }: Props) {
  const stacked = !useMediaQuery(DETAIL_SPLIT_MEDIA_QUERY);
  const isReadOnly = !payload.canEdit;

  return (
    <SettingsCardShell style={{ marginBottom: 18 }}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Availability</div>
        <div style={cardSubtitleStyle}>Turn the Help Centre and its Documentation and Support areas on or off. Advanced fields stay available without crowding the page.</div>
      </div>
      <div style={cardBodyStyle}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: stacked ? '1fr' : 'minmax(0, 1fr) minmax(0, 3fr)',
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
            <div style={columnLabelStyle}>Advanced availability</div>
            <p style={{ fontSize: 12, color: '#667085', margin: '0 0 12px', lineHeight: 1.45 }}>
              Domain, TLS and capacity checks used when workspace portals are published. Custom domains stay optional.
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: stacked ? '1fr' : 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
                gap: 24,
                alignItems: 'start',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <HelpCentreEditableValue
                  label="TLS management"
                  description="Choose whether certificates are handled by an external controller or managed Caddy."
                  display={payload.ingressMode === 'MANAGED_CADDY' ? 'Managed Caddy' : 'External controller'}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit TLS management"
                  initialValue={payload.ingressMode}
                  onSave={(ingressMode) => onSave({ ingressMode })}
                >
                  {({ value, setValue }) => (
                    <select value={value} onChange={(event) => setValue(event.target.value)} style={helpCentreInputStyle({ width: '100%', maxWidth: '100%', flex: 'none' })} autoFocus>
                      <option value="EXTERNAL">External controller</option>
                      <option value="MANAGED_CADDY">Managed Caddy</option>
                    </select>
                  )}
                </HelpCentreEditableValue>
                <HelpCentreEditableValue
                  label="DNS target"
                  description="Hostname workspace portals should point at when custom domains are used."
                  display={textDisplay(payload.dnsTarget)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit DNS target"
                  initialValue={payload.dnsTarget || ''}
                  onSave={(value) => onSave({ dnsTarget: value.trim() || null })}
                >
                  {({ value, setValue }) => (
                    <input value={value} onChange={(event) => setValue(event.target.value)} style={helpCentreInputStyle({ width: '100%', maxWidth: '100%' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
                <HelpCentreEditableValue
                  label="Proof lifetime"
                  description="Seconds a domain ownership proof remains valid."
                  display={payload.proofTtlSeconds + ' seconds'}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit proof lifetime"
                  initialValue={String(payload.proofTtlSeconds)}
                  onSave={(value) => onSave({ proofTtlSeconds: Number(value) })}
                >
                  {({ value, setValue }) => (
                    <input type="number" min={1} max={86400} value={value} onChange={(event) => setValue(event.target.value)} style={helpCentreInputStyle({ width: '100%', maxWidth: 120, flex: 'none' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
              </div>
              <div style={{ minWidth: 0 }}>
                <HelpCentreEditableValue
                  label="Portals per workspace"
                  description="Maximum number of portals a workspace may create."
                  display={String(payload.maxPortals)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit portals per workspace"
                  initialValue={String(payload.maxPortals)}
                  onSave={(value) => onSave({ maxPortals: Number(value) })}
                >
                  {({ value, setValue }) => (
                    <input type="number" min={1} value={value} onChange={(event) => setValue(event.target.value)} style={helpCentreInputStyle({ width: 100, flex: 'none' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
                <HelpCentreEditableValue
                  label="Domains per portal"
                  description="Maximum number of hostnames a portal may attach."
                  display={String(payload.maxDomains)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit domains per portal"
                  initialValue={String(payload.maxDomains)}
                  onSave={(value) => onSave({ maxDomains: Number(value) })}
                >
                  {({ value, setValue }) => (
                    <input type="number" min={1} value={value} onChange={(event) => setValue(event.target.value)} style={helpCentreInputStyle({ width: 100, flex: 'none' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
                <HelpCentreEditableValue
                  label="Permitted domain suffixes"
                  description="Suffixes workspace managers may attach. One host per line."
                  display={listDisplay(payload.permittedSuffixes)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit permitted domain suffixes"
                  initialValue={payload.permittedSuffixes.join('\n')}
                  onSave={(value) => onSave({ permittedSuffixes: splitHosts(value) })}
                >
                  {({ value, setValue }) => (
                    <textarea value={value} onChange={(event) => setValue(event.target.value)} rows={3} style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
              </div>
              <div style={{ minWidth: 0 }}>
                <HelpCentreEditableValue
                  label="Approved hostnames"
                  description="Hostnames already approved for portal routing. One host per line."
                  display={listDisplay(payload.approvedHostnames)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit approved hostnames"
                  initialValue={payload.approvedHostnames.join('\n')}
                  onSave={(value) => onSave({ approvedHostnames: splitHosts(value) })}
                >
                  {({ value, setValue }) => (
                    <textarea value={value} onChange={(event) => setValue(event.target.value)} rows={3} style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
                <HelpCentreEditableValue
                  label="Reserved hostnames"
                  description="Hostnames that cannot be claimed by workspace portals. One host per line."
                  display={listDisplay(payload.reservedHosts)}
                  isReadOnly={isReadOnly}
                  disabled={busy}
                  editLabel="Edit reserved hostnames"
                  initialValue={payload.reservedHosts.join('\n')}
                  onSave={(value) => onSave({ reservedHosts: splitHosts(value) })}
                >
                  {({ value, setValue }) => (
                    <textarea value={value} onChange={(event) => setValue(event.target.value)} rows={3} style={helpCentreInputStyle({ maxWidth: '100%', width: '100%' })} autoFocus />
                  )}
                </HelpCentreEditableValue>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SettingsCardShell>
  );
}
