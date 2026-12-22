import { Archive, Edit3, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import OrganisationDetailPanel from '../../../shared/components/organisation/OrganisationDetailPanel';
import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import CatalogueEntityFormModal, { type CatalogueEntityFormValues } from './CatalogueEntityFormModal';
import { emptyCellStyle, tableCardStyle, tdStyle, thStyle } from './CatalogueSheet';
import EntityActivityPreview from './EntityActivityPreview';

type OrgRow = {
  id: string;
  name: string;
  description: string;
  ownerUserId: string | null;
  owner: { id: string; fullName: string | null; email: string | null } | null;
  disabledAt: string | null;
  relatedCount: number;
  productCount: number;
  serviceCount: number;
  activityCount: number;
  activityOpenCount: number;
};

type OrgDetail = OrgRow & {
  customerCount: number;
  products: { id: string; name: string }[];
  services: { id: string; name: string }[];
  workspaces: { id: string; name: string }[];
};

type StatusFilter = 'all' | 'active' | 'archived';

const activeBadge = {
  display: 'inline-flex',
  padding: '2px 8px',
  borderRadius: 999,
  background: '#ecfdf5',
  color: '#047857',
  fontSize: 12,
  fontWeight: 600,
} as const;
const archivedBadge = { ...activeBadge, background: '#f1f5f9', color: '#64748b' };
const descEllipsis = {
  marginTop: 2,
  fontSize: 12,
  color: '#64748b',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: 280,
} as const;
const iconBtnStyle = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#64748b',
  padding: 4,
  display: 'inline-flex',
} as const;

function ownerLabel(org: { owner?: { fullName: string | null; email: string | null } | null }) {
  if (org.owner?.fullName) return org.owner.fullName;
  if (org.owner?.email) return org.owner.email;
  return '—';
}

export default function OrganisationDirectory({
  creating,
  cancel,
  selectedId,
  query,
  status,
  ownerFilter,
  directoryUsers,
  onOpenRelated,
}: {
  creating: boolean;
  cancel: () => void;
  selectedId?: string | null;
  query: string;
  status: StatusFilter;
  ownerFilter: string | null;
  directoryUsers: UserSelectorOption[];
  onOpenRelated?: (kind: 'product' | 'service', id: string) => void;
}) {
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<OrgDetail | null>(null);
  const [editing, setEditing] = useState<OrgDetail | null>(null);
  const headers = { Authorization: 'Bearer ' + localStorage.getItem('token'), 'Content-Type': 'application/json' };
  const url = getRuntimeApiBase() + '/api/catalogue/organisations';

  async function load() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(url, { headers, cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to load organisations.');
      setOrgs(await response.json());
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => { if (selectedId) void open(selectedId); }, [selectedId]);

  const editingInitial = useMemo(
    () => (editing ? { id: editing.id, name: editing.name, description: editing.description || '', ownerUserId: editing.ownerUserId } : null),
    [editing],
  );
  const editingRelations = useMemo(
    () => (editing ? { products: editing.products.map((row) => row.id), services: editing.services.map((row) => row.id), components: [] as string[] } : undefined),
    [editing],
  );

  const filtered = useMemo(() => orgs.filter((org) => {
    const hay = `${org.name} ${org.description || ''}`.toLowerCase();
    if (query && !hay.includes(query.toLowerCase())) return false;
    if (status === 'active' && org.disabledAt) return false;
    if (status === 'archived' && !org.disabledAt) return false;
    if (ownerFilter && org.ownerUserId !== ownerFilter) return false;
    return true;
  }), [orgs, query, status, ownerFilter]);

  async function open(id: string) {
    setMessage('');
    const detail = await fetch(url + '/' + id, { headers, cache: 'no-store' });
    if (!detail.ok) {
      setMessage('Unable to load organisation.');
      return;
    }
    setSelected(await detail.json());
  }

  async function post(body: Record<string, unknown>) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to save changes.');
      await load();
      if (selected) await open(selected.id);
      if (body.action === 'create') cancel();
      return data;
    } catch (err) {
      setMessage((err as Error).message);
      throw err;
    } finally {
      setBusy(false);
    }
  }

  async function saveForm(values: CatalogueEntityFormValues, id?: string) {
    await post({
      action: id ? 'rename' : 'create',
      id,
      name: values.name,
      description: values.description,
      ownerUserId: values.ownerUserId,
      productIds: values.relations.products || [],
      serviceIds: values.relations.services || [],
      workspaceIds: values.workspaceIds,
    });
    setEditing(null);
  }

  return (
    <>
      {message ? <p role="alert">{message}</p> : null}
      <div style={tableCardStyle}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--ng-border, #e2e8f0)' }}>
              <th style={thStyle}>Name</th>
              <th style={thStyle}>Owner</th>
              <th style={thStyle}>Related entities</th>
              <th style={thStyle}>Activities</th>
              <th style={thStyle}>Status</th>
              <th style={{ ...thStyle, width: 120 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {busy && !filtered.length ? (
              <tr>
                <td colSpan={6} style={emptyCellStyle}>
                  Loading…
                </td>
              </tr>
            ) : !filtered.length ? (
              <tr>
                <td colSpan={6} style={emptyCellStyle}>
                  No organisations match this filter.
                </td>
              </tr>
            ) : filtered.map((org) => (
              <tr key={org.id} style={{ borderBottom: '1px solid var(--ng-border, #f1f5f9)', cursor: 'pointer' }} onClick={() => void open(org.id)}>
                <td style={tdStyle}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <OrganisationTypeIcon size={15} box={28} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{org.name}</div>
                      {org.description ? <div style={descEllipsis}>{org.description}</div> : null}
                    </div>
                  </div>
                </td>
                <td style={tdStyle}>{ownerLabel(org)}</td>
                <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>
                  {org.relatedCount ? `${org.productCount} product${org.productCount === 1 ? '' : 's'} · ${org.serviceCount} service${org.serviceCount === 1 ? '' : 's'}` : 'No relationships'}
                </td>
                <td style={tdStyle}>{org.activityCount} total · {org.activityOpenCount} open</td>
                <td style={tdStyle}>
                  <span style={org.disabledAt ? archivedBadge : activeBadge}>{org.disabledAt ? 'Archived' : 'Active'}</span>
                </td>
                <td style={tdStyle} onClick={(event) => event.stopPropagation()}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button type="button" title="Edit" style={iconBtnStyle} onClick={() => { void fetch(url + '/' + org.id, { headers, cache: 'no-store' }).then(async (response) => { if (response.ok) setEditing(await response.json()); }); }}>
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      title={org.disabledAt ? 'Restore' : 'Archive'}
                      style={iconBtnStyle}
                      onClick={() => void post({ id: org.id, action: org.disabledAt ? 'restore' : 'disable' })}
                    >
                      {org.disabledAt ? <RotateCcw size={15} /> : <Archive size={15} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <CatalogueEntityFormModal
        open={creating || Boolean(editing)}
        kind="organisation"
        initial={editingInitial}
        initialRelations={editingRelations}
        directoryUsers={directoryUsers}
        saving={busy}
        onClose={() => { cancel(); setEditing(null); }}
        onSubmit={(values) => saveForm(values, editing?.id)}
      />
      {selected ? (
        <OrganisationDetailPanel
          organisation={{
            ...selected,
            products: selected.products.map((row) => ({ ...row, type: 'product' as const })),
            services: selected.services.map((row) => ({ ...row, type: 'service' as const })),
          }}
          canEdit
          busy={busy}
          error={message}
          activities={<EntityActivityPreview kind="organisation" entityId={selected.id} />}
          onClose={() => setSelected(null)}
          onEdit={() => setEditing(selected)}
          onDisable={() => post({ id: selected.id, action: selected.disabledAt ? 'restore' : 'disable' })}
          onOpenRelated={onOpenRelated}
        />
      ) : null}
    </>
  );
}
