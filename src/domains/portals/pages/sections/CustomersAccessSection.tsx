import { useWorkspaceHref } from '../../../../shared/routing/workspace-route';
import { Mail, Pencil, Plus, Power } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ActionButton from '../../../../shared/components/ActionButton';
import ActionIconButton from '../../../../shared/components/ActionIconButton';
import SearchableSingleSelect from '../../../../shared/components/SearchableSingleSelect';
import CatalogueEntityFormModal from '../../../../shared/components/CatalogueEntityFormModal';
import OrganisationDetailPanel from '../../../../shared/components/organisation/OrganisationDetailPanel';
import OrganisationTypeIcon from '../../../../shared/components/organisation/OrganisationTypeIcon';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';
import { showConfirm } from '../../../../shared/components/notice';
import { errorMessage, portalRequest } from '../../api/management';
import {
  createDeskOrganisation,
  deskCustomersPath,
  listDeskCustomers,
  listDeskOrganisations,
  type DeskCustomer,
  type DeskOrganisation,
} from '../../api/desk-customers';
import AddCustomerModal from '../../components/AddCustomerModal';
import CustomerMessageModal from '../../components/CustomerMessageModal';
import EditCustomerModal from '../../components/EditCustomerModal';

type Props = {
  documentation?: boolean;
  workspaceId: string;
  portalId: string;
  path: string;
  revision: number;
  disabled?: boolean;
  save: (data: unknown) => Promise<unknown>;
  changeGrant: (email: string, revoke?: boolean) => Promise<unknown>;
  saveError?: string;
};

export default function CustomersAccessSection(props: Props) {
  const workspacePath = useWorkspaceHref(props.workspaceId);
  const [organisations, setOrganisations] = useState<DeskOrganisation[]>([]);
  const [customers, setCustomers] = useState<DeskCustomer[]>([]);
  const [role, setRole] = useState<'OWNER' | 'MANAGER' | 'MEMBER'>('MEMBER');
  const [canManageCredentials, setCanManageCredentials] = useState(false);
  const [canCreateOrganisation, setCanCreateOrganisation] = useState(false);
  const [filter, setFilter] = useState('all');
  const [orgSearch, setOrgSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [page, setPage] = useState(0);
  const [next, setNext] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);
  const [editing, setEditing] = useState<DeskCustomer | null>(null);
  const [mailing, setMailing] = useState<DeskCustomer | null>(null);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [panel, setPanel] = useState<{
    id: string; name: string; disabledAt: string | null; customerCount: number;
    products: { id: string; name: string; type: 'product' }[];
    services: { id: string; name: string; type: 'service' }[];
    workspaces: { id: string; name: string }[];
  } | null>(null);
  const [activityPanel, setActivityPanel] = useState<{ customer: DeskCustomer; status: 'open' | 'closed' } | null>(null);
  const [activities, setActivities] = useState<{ key: string; summary: string; status: string }[]>([]);

  const load = useCallback(async () => {
    setBusy(true);
    setMessage('');
    try {
      const [orgs, list] = await Promise.all([
        listDeskOrganisations(props.workspaceId, props.portalId),
        listDeskCustomers(props.workspaceId, props.portalId, {
          organisationId: filter,
          q: customerSearch,
          page,
        }),
      ]);
      setOrganisations(orgs.organisations);
      setRole(orgs.role);
      setCanManageCredentials(orgs.canManageCredentials);
      setCanCreateOrganisation(orgs.canCreateOrganisation);
      setCustomers(list.customers);
      setNext(list.next);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [props.workspaceId, props.portalId, filter, customerSearch, page]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!canCreateOrganisation) return;
    let cancelled = false;
    (async () => {
      try {
        const base = ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
        const res = await fetch(`${base}/api/system/users?lifecycle=active`, { credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || cancelled) return;
        const itemsRaw = Array.isArray((data as any).items)
          ? (data as any).items
          : Array.isArray((data as any).users)
            ? (data as any).users
            : Array.isArray(data)
              ? data
              : [];
        setDirectoryUsers(
          itemsRaw
            .filter((u: { lifecycleStatus?: string | null; isAccountEnabled?: boolean }) => (u.lifecycleStatus || 'ACTIVE') === 'ACTIVE' && u.isAccountEnabled !== false)
            .map((u: { id: string; email?: string; fullName?: string | null; avatarFileId?: string | null; lifecycleStatus?: string | null }) => ({
              id: String(u.id),
              email: String(u.email || ''),
              fullName: u.fullName || undefined,
              avatarFileId: u.avatarFileId ?? null,
              lifecycleStatus: u.lifecycleStatus ?? 'ACTIVE',
            })),
        );
      } catch {
        /* owner list stays empty when the directory is unavailable */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canCreateOrganisation]);

  const visibleOrgs = useMemo(
    () => organisations.filter((org) => org.name.toLowerCase().includes(orgSearch.trim().toLowerCase())),
    [organisations, orgSearch],
  );

  async function openOrganisation(id: string) {
    setPanelId(id);
    const token = localStorage.getItem('token');
    const headers = { Authorization: 'Bearer ' + token };
    const base = ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
    try {
      const response = await fetch(base + '/api/catalogue/organisations/' + id, { headers, cache: 'no-store' });
      if (!response.ok) throw new Error('Unable to load organisation');
      const data = await response.json();
      setPanel({
        id: data.id,
        name: data.name,
        disabledAt: data.disabledAt,
        customerCount: data.customerCount,
        products: (data.products || []).map((row: { id: string; name: string }) => ({ ...row, type: 'product' as const })),
        services: (data.services || []).map((row: { id: string; name: string }) => ({ ...row, type: 'service' as const })),
        workspaces: data.workspaces || [],
      });
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function changeMembership(customer: DeskCustomer, organisationId: string | null) {
    if (customer.organisation && !organisationId && !await showConfirm({
      title:'Remove organisation membership?',
      message:'This changes access in every workspace using '+customer.organisation.name+'.',
      confirmLabel:'Remove'
    })) return;
    if (customer.organisation && organisationId && customer.organisation.id !== organisationId) {
      const ok = await showConfirm({
        title: 'Move customer',
        message: 'This person already belongs to ' + customer.organisation.name + '. Moving them changes access in every workspace that uses that organisation.',
        confirmLabel: 'Move',
      });
      if (!ok) return;
    }
    try {
      await portalRequest(deskCustomersPath(props.workspaceId, props.portalId) + '/customers/' + customer.id + '/membership', 'PATCH', {
        organisationId,
        revision: customer.revision,
        confirmMove: true,
      });
      await load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function toggleAccess(customer: DeskCustomer) {
    if (!canManageCredentials) return;
    const disabling = !customer.disabledAt;
    if (disabling) {
      const ok = await showConfirm({
        title: 'Disable customer',
        message: 'This customer will lose access in every workspace that currently allows them. Staff login for internal accounts stays available.',
        confirmLabel: 'Disable',
        variant: 'danger',
      });
      if (!ok) return;
    }
    try {
      await portalRequest(deskCustomersPath(props.workspaceId, props.portalId) + '/customers/' + customer.id + '/access', 'POST', {
        disabled: disabling,
        revision: customer.revision,
      });
      await load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function openActivities(customer: DeskCustomer, status: 'open' | 'closed') {
    setActivityPanel({ customer, status });
    try {
      const result = await portalRequest<{ items: { key: string; summary: string; status: string }[] }>(
        deskCustomersPath(props.workspaceId, props.portalId) + '/customers/' + customer.id + '/activities?status=' + status,
      );
      setActivities(result.items);
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <div className="portal-config-section" data-testid="customers-access">
      <div className="customers-access-layout" style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 33%) minmax(0, 1fr)', gap: 20 }}>
        <aside>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input
              type="search"
              value={orgSearch}
              onChange={(event) => setOrgSearch(event.target.value)}
              placeholder="Search organisations"
              aria-label="Search organisations"
              style={input}
            />
            {canCreateOrganisation ? (
              <ActionIconButton icon={Plus} title="Create organisation" ariaLabel="Create organisation" onClick={() => setCreateOpen(true)} />
            ) : null}
          </div>
          <button type="button" onClick={() => { setFilter('all'); setPage(0); }} style={card(filter === 'all')}>All</button>
          {visibleOrgs.map((org) => (
            <div key={org.id} style={{ display: 'flex', gap: 6, alignItems: 'stretch', marginTop: 8 }}>
              <button type="button" onClick={() => { setFilter(org.id); setPage(0); }} style={{ ...card(filter === org.id), flex: 1, display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left' }}>
                <OrganisationTypeIcon size={14} box={28} />
                <span>
                  <strong>{org.name}</strong>
                  <div style={{ color: '#64748b', fontSize: 12 }}>{org.customerCount} customers</div>
                </span>
              </button>
              <ActionIconButton icon={Pencil} title="Edit organisation" ariaLabel={'Edit ' + org.name} onClick={() => void openOrganisation(org.id)} />
            </div>
          ))}
        </aside>
        <section>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <input
              type="search"
              value={customerSearch}
              onChange={(event) => { setCustomerSearch(event.target.value); setPage(0); }}
              placeholder="Search customers"
              aria-label="Search customers"
              style={{ ...input, maxWidth: 280 }}
            />
            <ActionButton text="Add Customer" icon={Plus} color="black" onClick={() => setAddOpen(true)} />
          </div>
          {message ? <p role="alert">{message}</p> : null}
          <div style={{ overflowX: 'auto', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 12 }}>
            <table className="customers-access-table" style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Customer', 'Organisation', ...(props.documentation?[]:['Activities']), 'Actions'].map((label) => (
                    <th key={label} style={th}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id} style={{ borderTop: '1px solid var(--ng-border, #e2e8f0)' }}>
                    <td style={td}>
                      <div style={{ fontWeight: 600 }}>{customer.fullName}</div>
                      <div style={{ color: '#64748b', fontSize: 12 }}>{customer.email}</div>
                      {customer.pending ? <div style={{ fontSize: 12, color: '#b45309' }}>Pending</div> : null}
                      {customer.disabledAt ? <div style={{ fontSize: 12, color: '#b91c1c' }}>Disabled</div> : null}
                    </td>
                    <td style={td}>
                      <SearchableSingleSelect
                        options={organisations.map((org) => ({ id: org.id, label: org.name, leading: <OrganisationTypeIcon size={12} box={20} /> }))}
                        value={customer.organisation?.id || null}
                        allowClear
                        placeholder="No organisation"
                        onChange={(id) => void changeMembership(customer, id)}
                      />
                    </td>
                    {!props.documentation && <td style={td}>
                      <button type="button" style={linkBtn} onClick={() => void openActivities(customer, 'open')}>{customer.activities.open} open</button>
                      {' · '}
                      <button type="button" style={linkBtn} onClick={() => void openActivities(customer, 'closed')}>{customer.activities.closed} closed</button>
                    </td>}
                    <td style={td}>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <ActionIconButton icon={Mail} title="Send email" ariaLabel={'Email ' + customer.fullName} onClick={() => setMailing(customer)} />
                        {canManageCredentials ? (
                          <ActionIconButton icon={Pencil} title="Edit customer" ariaLabel={'Edit ' + customer.fullName} onClick={() => setEditing(customer)} />
                        ) : null}
                        {canManageCredentials ? (
                          <ActionIconButton
                            icon={Power}
                            title={customer.disabledAt ? 'Enable customer' : 'Disable customer'}
                            ariaLabel={(customer.disabledAt ? 'Enable ' : 'Disable ') + customer.fullName}
                            onClick={() => void toggleAccess(customer)}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
                {!customers.length ? (
                  <tr><td colSpan={4} style={td}>{busy ? 'Loading customers…' : 'No customers match this view.'}</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            {page > 0 ? <ActionButton text="Previous" onClick={() => setPage(page - 1)} /> : null}
            {next != null ? <ActionButton text="Next" onClick={() => setPage(next)} /> : null}
          </div>
          {activityPanel ? (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ fontSize: 14 }}>{activityPanel.customer.fullName} · {activityPanel.status}</h3>
              {activities.map((item) => (
                <p key={item.key}><Link to={workspacePath + '/activities/' + item.key}>{item.key} · {item.summary}</Link> · {item.status}</p>
              ))}
              {!activities.length ? <p>No matching activities.</p> : null}
            </div>
          ) : null}
        </section>
      </div>
      <style>{`@media (max-width: 800px) { .customers-access-layout { grid-template-columns: 1fr !important; } } .customers-access-table th, .customers-access-table td { white-space: nowrap; } .customers-access-table td:first-child { white-space: normal; }`}</style>
      <AddCustomerModal
        open={addOpen}
        workspaceId={props.workspaceId}
        portalId={props.portalId}
        organisations={organisations}
        defaultOrganisationId={filter === 'all' ? null : filter}
        onClose={() => setAddOpen(false)}
        onSaved={() => void load()}
      />
      <EditCustomerModal
        open={Boolean(editing)}
        workspaceId={props.workspaceId}
        portalId={props.portalId}
        customer={editing}
        organisations={organisations}
        canManageCredentials={canManageCredentials}
        onClose={() => setEditing(null)}
        onSaved={() => void load()}
      />
      <CustomerMessageModal customer={mailing} workspaceId={props.workspaceId} portalId={props.portalId} onClose={() => setMailing(null)} />
      <CatalogueEntityFormModal
        open={createOpen}
        kind="organisation"
        saving={creating}
        directoryUsers={directoryUsers}
        initialWorkspaceIds={[props.workspaceId]}
        onClose={() => { if (!creating) setCreateOpen(false); }}
        onSubmit={async (values) => {
          setCreating(true);
          try {
            await createDeskOrganisation(props.workspaceId, props.portalId, {
              name: values.name,
              description: values.description,
              ownerUserId: values.ownerUserId,
              productIds: values.relations.products || [],
              serviceIds: values.relations.services || [],
              workspaceIds: values.workspaceIds,
            });
            setCreateOpen(false);
            await load();
          } finally {
            setCreating(false);
          }
        }}
      />
      {panel && panelId ? (
        <OrganisationDetailPanel
          organisation={panel}
          canEdit={false}
          onClose={() => { setPanel(null); setPanelId(null); }}
        />
      ) : null}
      <span hidden>{role}</span>
    </div>
  );
}

const input: React.CSSProperties = { padding: '8px 12px', border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 8, width: '100%' };
const th: React.CSSProperties = { textAlign: 'left', padding: '12px 14px', fontSize: 12, color: '#64748b', whiteSpace: 'nowrap' };
const td: React.CSSProperties = { padding: '12px 14px', verticalAlign: 'top' };
const linkBtn: React.CSSProperties = { border: 0, background: 'none', color: 'inherit', cursor: 'pointer', padding: 0 };
function card(active: boolean): React.CSSProperties {
  return {
    width: '100%',
    textAlign: 'left',
    padding: 12,
    borderRadius: 10,
    border: active ? '1px solid #111827' : '1px solid var(--ng-border, #e2e8f0)',
    background: active ? '#f8fafc' : '#fff',
    cursor: 'pointer',
  };
}
