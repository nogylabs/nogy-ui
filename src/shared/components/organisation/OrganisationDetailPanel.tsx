import { Archive, CloudCog, Package, PenLine, RotateCcw, Users, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import ActionButton from '../ActionButton';
import { useCancelOnEscape } from '../../hooks/useCancelOnEscape';
import OrganisationTypeIcon from './OrganisationTypeIcon';

export type OrganisationLinkOption = { id: string; name: string; type: 'product' | 'service' };

export type OrganisationEditorValue = {
  id: string;
  name: string;
  description?: string;
  ownerUserId?: string | null;
  owner?: { id: string; fullName: string | null; email: string | null } | null;
  disabledAt: string | null;
  customerCount: number;
  products: OrganisationLinkOption[];
  services: OrganisationLinkOption[];
  workspaces: { id: string; name: string }[];
};

type Props = {
  organisation: OrganisationEditorValue;
  productOptions?: OrganisationLinkOption[];
  serviceOptions?: OrganisationLinkOption[];
  canEdit?: boolean;
  busy?: boolean;
  error?: string;
  activities?: ReactNode;
  onClose: () => void;
  onEdit?: () => void;
  onRename?: (name: string) => Promise<void> | void;
  onDisable?: () => Promise<void> | void;
  onSaveLinks?: (entityIds: string[]) => Promise<void> | void;
  onOpenRelated?: (kind: 'product' | 'service', id: string) => void;
};

function ownerLabel(organisation: OrganisationEditorValue) {
  if (organisation.owner?.fullName) return organisation.owner.fullName;
  if (organisation.owner?.email) return organisation.owner.email;
  return '—';
}

const KIND_META = {
  product: { icon: Package, color: '#1d4ed8', bg: '#eff6ff', label: 'Product' },
  service: { icon: CloudCog, color: '#0f766e', bg: '#f0fdfa', label: 'Service' },
} as const;

function RelatedChip({
  kind,
  name,
  onClick,
}: {
  kind: 'product' | 'service';
  name: string;
  onClick?: () => void;
}) {
  const meta = KIND_META[kind];
  const Icon = meta.icon;
  const interactive = Boolean(onClick);
  return (
    <button
      type="button"
      disabled={!interactive}
      onClick={onClick}
      title={name}
      style={{
        ...chipStyle,
        cursor: interactive ? 'pointer' : 'default',
        opacity: interactive ? 1 : 0.95,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 26,
          height: 26,
          borderRadius: 8,
          background: meta.bg,
          color: meta.color,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Icon size={14} />
      </span>
      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--ng-text, #0f172a)' }}>{name}</span>
      <span style={{ fontSize: 10, color: meta.color, fontWeight: 600, textTransform: 'uppercase' }}>
        {meta.label.slice(0, 1)}
      </span>
    </button>
  );
}

/** Shared right-hand organisation panel matching the Product catalogue sheet. */
export default function OrganisationDetailPanel({
  organisation,
  canEdit = false,
  busy = false,
  error = '',
  activities,
  onClose,
  onEdit,
  onDisable,
  onOpenRelated,
}: Props) {
  useCancelOnEscape(true, onClose);
  const related = organisation.products.length + organisation.services.length;
  return (
    <div style={overlay} onClick={onClose}>
      <aside style={sheet} onClick={(event) => event.stopPropagation()} aria-label="Organisation detail">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <OrganisationTypeIcon size={20} box={40} />
            <div>
              <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>Organisation</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>{organisation.name}</h2>
              </div>
            </div>
          </div>
          <button type="button" style={iconBtn} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p style={{ color: organisation.description ? 'inherit' : '#94a3b8', whiteSpace: 'pre-wrap', marginTop: 12 }}>
          {organisation.description || 'No description provided.'}
        </p>
        {canEdit ? (
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {onEdit ? <ActionButton text="Edit" icon={PenLine} color="black" onClick={onEdit} /> : null}
            {onDisable ? (
              <ActionButton
                text={organisation.disabledAt ? 'Restore' : 'Archive'}
                icon={organisation.disabledAt ? RotateCcw : Archive}
                color="gray"
                enabled={!busy}
                onClick={() => void onDisable()}
              />
            ) : null}
          </div>
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
        <section style={sectionBlock}>
          <h3 style={sectionTitle}>Overview</h3>
          <dl style={overview}>
            <div>
              <dt style={dt}>Owner</dt>
              <dd style={dd}>{ownerLabel(organisation)}</dd>
            </div>
            <div>
              <dt style={dt}>Status</dt>
              <dd style={dd}>
                <span style={organisation.disabledAt ? archivedBadge : activeBadge}>
                  {organisation.disabledAt ? 'Archived' : 'Active'}
                </span>
              </dd>
            </div>
            <div>
              <dt style={dt}>Relationships</dt>
              <dd style={dd}>{related}</dd>
            </div>
            <div>
              <dt style={dt}>Customers</dt>
              <dd style={dd}>{organisation.customerCount}</dd>
            </div>
          </dl>
        </section>
        <section style={sectionBlock}>
          <h3 style={sectionTitle}>
            Related entities <span style={{ fontWeight: 400, color: '#64748b' }}>({related})</span>
          </h3>
          {related === 0 ? (
            <div style={{ fontSize: 13, color: '#94a3b8' }}>No related entities.</div>
          ) : (
            <>
              {organisation.products.length ? (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                    Products ({organisation.products.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {organisation.products.map((row) => (
                      <RelatedChip
                        key={row.id}
                        kind="product"
                        name={row.name}
                        onClick={onOpenRelated ? () => onOpenRelated('product', row.id) : undefined}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
              {organisation.services.length ? (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                    Services ({organisation.services.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {organisation.services.map((row) => (
                      <RelatedChip
                        key={row.id}
                        kind="service"
                        name={row.name}
                        onClick={onOpenRelated ? () => onOpenRelated('service', row.id) : undefined}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
        <section style={sectionBlock}>
          <h3 style={sectionTitle}>
            Associated workspaces{' '}
            <span style={{ fontWeight: 400, color: '#64748b' }}>({organisation.workspaces.length})</span>
          </h3>
          {!organisation.workspaces.length ? (
            <div style={{ fontSize: 13, color: '#94a3b8' }}>No associated workspaces.</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {organisation.workspaces.map((workspace) => (
                <span key={workspace.id} style={wsBadge}>
                  <Users size={12} /> {workspace.name}
                </span>
              ))}
            </div>
          )}
        </section>
        {activities ? (
          <section style={sectionBlock}>
            <h3 style={sectionTitle}>Related activities</h3>
            {activities}
          </section>
        ) : null}
      </aside>
    </div>
  );
}

const overlay: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.35)',
  zIndex: 900,
  display: 'flex',
  justifyContent: 'flex-end',
};
const sheet: CSSProperties = {
  width: 'min(520px, 100%)',
  height: '100%',
  background: 'var(--ng-surface, #fff)',
  boxShadow: '-12px 0 40px rgba(15,23,42,0.18)',
  padding: 24,
  overflowY: 'auto',
  boxSizing: 'border-box',
};
const iconBtn: CSSProperties = {
  border: 'none',
  background: 'none',
  padding: 6,
  borderRadius: 8,
  cursor: 'pointer',
  color: '#64748b',
  display: 'inline-flex',
  alignItems: 'center',
};
const sectionBlock: CSSProperties = { marginTop: 24 };
const sectionTitle: CSSProperties = { margin: '0 0 10px', fontSize: 14, fontWeight: 700 };
const overview: CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 20px', margin: 0 };
const dt: CSSProperties = { fontSize: 12, color: '#64748b', margin: 0 };
const dd: CSSProperties = { margin: '4px 0 0', fontSize: 14, fontWeight: 600 };
const chipStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 999,
  background: 'var(--ng-surface, #fff)',
  maxWidth: '100%',
  padding: '4px 10px 4px 4px',
};
const wsBadge: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '4px 10px',
  borderRadius: 999,
  background: '#f1f5f9',
  fontSize: 12,
  fontWeight: 500,
};
const activeBadge: CSSProperties = {
  display: 'inline-flex',
  padding: '2px 8px',
  borderRadius: 999,
  background: '#ecfdf5',
  color: '#047857',
  fontSize: 12,
  fontWeight: 600,
};
const archivedBadge: CSSProperties = { ...activeBadge, background: '#f1f5f9', color: '#64748b' };
