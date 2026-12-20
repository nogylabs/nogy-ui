import {CatalogueSheet,tableCardStyle,thStyle,tdStyle,emptyCellStyle} from '../components/CatalogueSheet';
import OrganisationDirectory from '../components/OrganisationDirectory';
import { Archive, Edit3, GitBranch, List, Plus, RotateCcw, Search, Users, X } from 'lucide-react';
import OrganisationTypeIcon from '../../../shared/components/organisation/OrganisationTypeIcon';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import { showToast } from '../../../shared/components/toast';
import { getCurrentUser } from '../../../shared/lib/auth';
import {
  archiveCatalogueEntity,
  createCatalogueEntity,
  createProductVersion,
  fetchVersionActivitySummary,
  getCatalogueEntity,
  listCatalogueEntities,
  listProductVersions,
  restoreCatalogueEntity,
  syncCatalogueRelationships,
  updateCatalogueEntity,
  updateProductVersion,
  type CatalogueEntity,
  type CatalogueKind,
  type ProductVersion,
  type ProductVersionInput,
} from '../api/catalogue.api';
import CatalogueEntityChip from '../components/CatalogueEntityChip';
import CatalogueEntityFormModal, {
  type CatalogueEntityFormValues,
} from '../components/CatalogueEntityFormModal';
import CatalogueRelationshipsGraph from '../components/CatalogueRelationshipsGraph';
import CatalogueTypeIcon, { catalogueKindMeta } from '../components/CatalogueTypeIcon';
import CatalogueVersionFormModal from '../components/CatalogueVersionFormModal';
import EntityActivityPreview from '../components/EntityActivityPreview';

type StatusFilter = 'all' | 'active' | 'archived';
type ViewMode = 'list' | 'relationships';

function canManageGlobally(role?: string): boolean {
  return role === 'ADMIN' || role === 'SYSTEM_ADMIN';
}

function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

function ownerLabel(entity: CatalogueEntity): string {
  if (entity.owner?.fullName) return entity.owner.fullName;
  if (entity.owner?.email) return entity.owner.email;
  return '—';
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString();
}

/** NG-759-P11 — compact related-entity counts (sample: "2 services · 3 components"). */
function formatRelationCounts(entity: CatalogueEntity): string {
  const c = entity.relationCounts;
  if (!c) return '—';
  const parts: string[] = [];
  if (c.products) parts.push(`${c.products} product${c.products === 1 ? '' : 's'}`);
  if (c.services) parts.push(`${c.services} service${c.services === 1 ? '' : 's'}`);
  if (c.components) parts.push(`${c.components} component${c.components === 1 ? '' : 's'}`);
  return parts.length ? parts.join(' · ') : 'No relationships';
}

function formatActivityCounts(entity: CatalogueEntity): string {
  const a = entity.activityCounts;
  if (!a || !a.bindingReady) return '—';
  return `${a.total} total · ${a.open} open`;
}

export default function ProductsServicesPage() {
  const user = getCurrentUser();
  const manageGlobal = canManageGlobally(user?.globalRole);

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [organisations,showOrganisations]=useState(false);
  const [createOrg,setCreateOrg]=useState(false);
  const [tab, setTab] = useState<CatalogueKind>('product');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [ownerFilter, setOwnerFilter] = useState<string | null>(null);
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<CatalogueEntity[]>([]);
  const [counts, setCounts] = useState({ product: 0, service: 0, component: 0, organisation: 0 });
  const [selectedOrganisation, setSelectedOrganisation] = useState<string | null>(null);
  const [reverseOrganisations, setReverseOrganisations] = useState<{ id: string; name: string }[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogueEntity | null>(null);
  const [saving, setSaving] = useState(false);

  const [selected, setSelected] = useState<CatalogueEntity | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [versions, setVersions] = useState<ProductVersion[]>([]);
  /** NG-790 — versionId → total activities linked via VERSION field */
  const [versionActivityTotals, setVersionActivityTotals] = useState<Record<string, number>>({});
  const [nameById, setNameById] = useState<Record<string, { name: string; type: CatalogueKind }>>({});

  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [editingVersion, setEditingVersion] = useState<ProductVersion | null>(null);
  const [versionSaving, setVersionSaving] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  useEffect(() => {
    // Admin-only directory (GET /api/system/users). Non-admins get 403 — skip the call
    // so owner/member can still open the catalogue (NG-766-P1).
    if (!manageGlobal) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${apiBase()}/api/system/users?lifecycle=active`, { credentials: 'include' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return;
        const itemsRaw = Array.isArray((data as any).items)
          ? (data as any).items
          : Array.isArray((data as any).users)
            ? (data as any).users
            : Array.isArray(data)
              ? data
              : [];
        if (cancelled) return;
        setDirectoryUsers(
          itemsRaw
            .filter((u: any) => (u.lifecycleStatus || 'ACTIVE') === 'ACTIVE' && u.isAccountEnabled !== false)
            .map((u: any) => ({
              id: String(u.id),
              email: String(u.email || ''),
              fullName: u.fullName || undefined,
              avatarFileId: u.avatarFileId ?? null,
              lifecycleStatus: u.lifecycleStatus ?? 'ACTIVE',
            })),
        );
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [manageGlobal]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await listCatalogueEntities(tab, {
        q: debouncedQ || undefined,
        status,
        ownerUserId: ownerFilter || undefined,
        pageSize: 100,
      });
      setItems(page.items);

      const allPages = await Promise.all(
        (['product', 'service', 'component'] as CatalogueKind[]).map((kind) =>
          listCatalogueEntities(kind, { status: 'active', pageSize: 100 }),
        ),
      );
      const map: Record<string, { name: string; type: CatalogueKind }> = {};
      const nextCounts = { product: 0, service: 0, component: 0, organisation: 0 };
      (['product', 'service', 'component'] as CatalogueKind[]).forEach((kind, idx) => {
        nextCounts[kind] = allPages[idx].items.length;
        for (const e of allPages[idx].items) map[e.id] = { name: e.name, type: e.type };
      });
      setNameById(map);
      if (manageGlobal) {
        const orgRes = await fetch(`${apiBase()}/api/catalogue/organisations`, { credentials: 'include' });
        if (orgRes.ok) nextCounts.organisation = ((await orgRes.json()) as unknown[]).length;
      }
      setCounts(nextCounts);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load catalogue');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tab, status, debouncedQ, ownerFilter, manageGlobal]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (entity: CatalogueEntity) => {
    setEditing(entity);
    setModalOpen(true);
  };

  const openDetail = async (entity: { id: string; type: CatalogueKind; name?: string }) => {
    setSelected({
      id: entity.id,
      type: entity.type,
      name: entity.name || nameById[entity.id]?.name || '',
      description: '',
      ownerUserId: null,
      archivedAt: null,
      createdAt: '',
      updatedAt: '',
    });
    setDetailLoading(true);
    setVersions([]);
    setVersionActivityTotals({});
    try {
      const full = await getCatalogueEntity(entity.type, entity.id);
      setSelected(full);
      try {
        const reverse = await fetch(`${apiBase()}/api/catalogue/organisations/by-entity/${entity.id}`, { credentials: 'include' });
        setReverseOrganisations(reverse.ok ? ((await reverse.json()).organisations || []) : []);
      } catch {
        setReverseOrganisations([]);
      }
      if (entity.type === 'product') {
        const v = await listProductVersions(entity.id);
        const items = v.items || [];
        setVersions(items);
        const totals: Record<string, number> = {};
        await Promise.all(
          items.map(async (row) => {
            try {
              const summary = await fetchVersionActivitySummary(entity.id, row.id);
              totals[row.id] = Number(summary?.counts?.total || 0);
            } catch {
              totals[row.id] = 0;
            }
          }),
        );
        setVersionActivityTotals(totals);
      }
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Failed to load details' });
    } finally {
      setDetailLoading(false);
    }
  };

  const onSubmitForm = async (values: CatalogueEntityFormValues) => {
    setSaving(true);
    try {
      let entityId = editing?.id;
      let entityKind: CatalogueKind = editing?.type || tab;
      if (editing) {
        await updateCatalogueEntity(editing.type, editing.id, {
          name: values.name,
          description: values.description,
          ownerUserId: values.ownerUserId,
        });
        await syncCatalogueRelationships(
          editing.type,
          editing.id,
          values.relations,
          values.previousRelations,
        );
        showToast({ variant: 'green', message: 'Updated' });
      } else {
        const created = await createCatalogueEntity(tab, {
          name: values.name,
          description: values.description,
          ownerUserId: values.ownerUserId,
          workspaceIds: values.workspaceIds,
        });
        entityId = created.id;
        entityKind = created.type;
        await syncCatalogueRelationships(created.type, created.id, values.relations, {});
        const failed = created.workspaceAssociation?.failed?.length || 0;
        if (failed > 0) {
          showToast({
            variant: 'yellow',
            message: `Created, but ${failed} workspace association(s) failed`,
          });
        } else {
          showToast({ variant: 'green', message: 'Created' });
        }
      }
      setModalOpen(false);
      await load();
      if (entityId) await openDetail({ id: entityId, type: entityKind, name: values.name });
    } finally {
      setSaving(false);
    }
  };

  const onArchiveToggle = async (entity: CatalogueEntity) => {
    try {
      if (entity.archivedAt) {
        await restoreCatalogueEntity(entity.type, entity.id);
        showToast({ variant: 'green', message: 'Restored' });
      } else {
        await archiveCatalogueEntity(entity.type, entity.id);
        showToast({ variant: 'green', message: 'Archived' });
      }
      await load();
      if (selected?.id === entity.id) setSelected(null);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Action failed' });
    }
  };

  const onSubmitVersion = async (values: ProductVersionInput) => {
    if (!selected || selected.type !== 'product') return;
    setVersionSaving(true);
    try {
      if (editingVersion) {
        await updateProductVersion(selected.id, editingVersion.id, values);
        showToast({ variant: 'green', message: 'Version updated' });
      } else {
        await createProductVersion(selected.id, values);
        showToast({ variant: 'green', message: 'Version added' });
      }
      setVersionModalOpen(false);
      setEditingVersion(null);
      const v = await listProductVersions(selected.id);
      const items = v.items || [];
      setVersions(items);
      const totals: Record<string, number> = {};
      await Promise.all(
        items.map(async (row) => {
          try {
            const summary = await fetchVersionActivitySummary(selected.id, row.id);
            totals[row.id] = Number(summary?.counts?.total || 0);
          } catch {
            totals[row.id] = 0;
          }
        }),
      );
      setVersionActivityTotals(totals);
    } finally {
      setVersionSaving(false);
    }
  };

  const relatedGroups = useMemo(() => {
    if (!selected?.relationships) return [];
    const groups: Array<{ kind: CatalogueKind; ids: string[] }> = [];
    for (const key of ['products', 'services', 'components'] as const) {
      const ids = selected.relationships[key] || [];
      if (!ids.length) continue;
      const kind: CatalogueKind =
        key === 'products' ? 'product' : key === 'services' ? 'service' : 'component';
      groups.push({ kind, ids });
    }
    return groups;
  }, [selected]);

  const createLabel = `Create ${catalogueKindMeta(tab).label}`;

  return (
    <div style={pageStyle} data-testid="products-services-page">
      <div style={headerStyle}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
            Organisational catalogue
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Products &amp; Services</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--ng-text-muted, #64748b)', fontSize: 14 }}>
            Manage the products, operational services and reusable components shared across NoGy.
          </p>
        </div>
        {manageGlobal ? (
          organisations?<ActionButton text="Create organisation" icon={Plus} color="black" onClick={()=>setCreateOrg(true)}/>:
          <ActionButton text={createLabel} icon={Plus} color="black" onClick={openCreate} />
        ) : null}
      </div>

      <div style={typeViewRowStyle}>
        <SegmentedTabs
          aria-label="Catalogue type"
          value={organisations?'organisation':tab}
          onChange={(value:CatalogueKind|'organisation')=>{setSelected(null);setCreateOrg(false);showOrganisations(value==='organisation');if(value!=='organisation')setTab(value)}}
          items={[
            { value: 'product', label: 'Products', icon: catalogueKindMeta('product').icon, count: counts.product },
            { value: 'service', label: 'Services', icon: catalogueKindMeta('service').icon, count: counts.service },
            {
              value: 'component',
              label: 'Components',
              icon: catalogueKindMeta('component').icon,
              count: counts.component,
            },
            ...(manageGlobal?[{value:'organisation' as const,label:'Organisations',leading:<OrganisationTypeIcon size={12} box={18} />,count:counts.organisation}]:[]),
          ]}
        />
        <SegmentedTabs
          aria-label="Catalogue view"
          value={viewMode}
          onChange={setViewMode}
          items={[
            { value: 'list', label: 'List View', icon: List },
            { value: 'relationships', label: 'Relationships View', icon: GitBranch },
          ]}
        />
      </div>

      {viewMode === 'relationships' ? (
        <CatalogueRelationshipsGraph
          onOpenEntity={(kind, id) => {
            if (kind === 'organisation') {
              showOrganisations(true);
              setViewMode('list');
              setSelectedOrganisation(id);
              return;
            }
            void openDetail({ id, type: kind });
          }}
        />
      ) : organisations&&manageGlobal? (
        <>
          <div style={filtersRowStyle}>
            <div style={searchWrapStyle}>
              <Search size={16} color="#94a3b8" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search organisations…"
                style={searchInputStyle}
              />
              {q ? (
                <button type="button" style={iconBtnStyle} aria-label="Clear search" onClick={() => setQ('')}>
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <label style={selectLabelStyle}>
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusFilter)}
                style={selectStyle}
                data-testid="catalogue-status-filter"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <div style={{ minWidth: 220, flex: '0 1 260px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Owner</div>
              <UserSelector
                users={directoryUsers}
                value={ownerFilter}
                onChange={(v) => setOwnerFilter(typeof v === 'string' ? v : null)}
                allowClear
                placeholder="All owners"
              />
            </div>
            {(status !== 'active' || ownerFilter) && (
              <button
                type="button"
                style={clearFiltersBtn}
                onClick={() => {
                  setStatus('active');
                  setOwnerFilter(null);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <OrganisationDirectory
            creating={createOrg}
            cancel={()=>setCreateOrg(false)}
            selectedId={selectedOrganisation}
            query={debouncedQ}
            status={status}
            ownerFilter={ownerFilter}
            directoryUsers={directoryUsers}
            onOpenRelated={(kind, id) => {
              setSelectedOrganisation(null);
              showOrganisations(false);
              setTab(kind);
              void openDetail({ id, type: kind });
            }}
          />
        </>
      ) : (
        <>
          <div style={filtersRowStyle}>
            <div style={searchWrapStyle}>
              <Search size={16} color="#94a3b8" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search ${catalogueKindMeta(tab).plural.toLowerCase()}…`}
                style={searchInputStyle}
              />
              {q ? (
                <button type="button" style={iconBtnStyle} aria-label="Clear search" onClick={() => setQ('')}>
                  <X size={14} />
                </button>
              ) : null}
            </div>
            <label style={selectLabelStyle}>
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusFilter)}
                style={selectStyle}
                data-testid="catalogue-status-filter"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <div style={{ minWidth: 220, flex: '0 1 260px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Owner</div>
              <UserSelector
                users={directoryUsers}
                value={ownerFilter}
                onChange={(v) => setOwnerFilter(typeof v === 'string' ? v : null)}
                allowClear
                placeholder="All owners"
              />
            </div>
            {(status !== 'active' || ownerFilter) && (
              <button
                type="button"
                style={clearFiltersBtn}
                onClick={() => {
                  setStatus('active');
                  setOwnerFilter(null);
                }}
              >
                Clear filters
              </button>
            )}
          </div>

          {error ? <div style={errorBannerStyle}>{error}</div> : null}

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
                {loading ? (
                  <tr>
                    <td colSpan={6} style={emptyCellStyle}>
                      Loading…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={emptyCellStyle}>
                      No {catalogueKindMeta(tab).plural.toLowerCase()} match this filter.
                    </td>
                  </tr>
                ) : (
                  items.map((entity) => (
                    <tr
                      key={entity.id}
                      style={{ borderBottom: '1px solid var(--ng-border, #f1f5f9)', cursor: 'pointer' }}
                      onClick={() => void openDetail(entity)}
                    >
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <CatalogueTypeIcon kind={entity.type} size={15} box={28} />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 600 }}>{entity.name}</span>
                              {entity.isSample ? <span style={exampleBadgeStyle}>Example data</span> : null}
                            </div>
                            {entity.description ? (
                              <div style={descEllipsis}>{entity.description}</div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td style={tdStyle}>{ownerLabel(entity)}</td>
                      <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{formatRelationCounts(entity)}</td>
                      <td style={tdStyle} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          style={activityLinkStyle}
                          title="Open related activities"
                          onClick={() => void openDetail(entity)}
                        >
                          {formatActivityCounts(entity)}
                        </button>
                      </td>
                      <td style={tdStyle}>
                        <span style={entity.archivedAt ? archivedBadge : activeBadge}>
                          {entity.archivedAt ? 'Archived' : 'Active'}
                        </span>
                      </td>
                      <td style={tdStyle} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {(manageGlobal || entity.capabilities?.canEdit) && (
                            <button type="button" title="Edit" style={iconBtnStyle} onClick={() => openEdit(entity)}>
                              <Edit3 size={15} />
                            </button>
                          )}
                          {manageGlobal ? (
                            <button
                              type="button"
                              title={entity.archivedAt ? 'Restore' : 'Archive'}
                              style={iconBtnStyle}
                              onClick={() => void onArchiveToggle(entity)}
                            >
                              {entity.archivedAt ? <RotateCcw size={15} /> : <Archive size={15} />}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {selected ? (
        <CatalogueSheet close={()=>setSelected(null)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <CatalogueTypeIcon kind={selected.type} size={20} box={40} />
                <div>
                  <div style={{ fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                    {catalogueKindMeta(selected.type).label}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <h2 style={{ margin: 0, fontSize: 20 }}>{selected.name}</h2>
                    {selected.isSample ? <span style={exampleBadgeStyle}>Example data</span> : null}
                  </div>
                </div>
              </div>
              <button type="button" style={iconBtnStyle} onClick={() => setSelected(null)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            {detailLoading ? (
              <p style={{ color: '#64748b' }}>Loading…</p>
            ) : (
              <>
                <p style={{ color: selected.description ? 'inherit' : '#94a3b8', whiteSpace: 'pre-wrap', marginTop: 12 }}>
                  {selected.description || 'No description provided.'}
                </p>

                <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                  {(manageGlobal || selected.capabilities?.canEdit) && (
                    <ActionButton text="Edit" icon={Edit3} color="black" onClick={() => openEdit(selected)} />
                  )}
                  {manageGlobal ? (
                    <ActionButton
                      text={selected.archivedAt ? 'Restore' : 'Archive'}
                      icon={selected.archivedAt ? RotateCcw : Archive}
                      color="gray"
                      onClick={() => void onArchiveToggle(selected)}
                    />
                  ) : null}
                </div>

                <section style={sectionBlock}>
                  <h3 style={sectionTitleStyle}>Overview</h3>
                  <dl style={overviewGrid}>
                    <div>
                      <dt style={dtStyle}>Owner</dt>
                      <dd style={ddStyle}>{ownerLabel(selected)}</dd>
                    </div>
                    <div>
                      <dt style={dtStyle}>Status</dt>
                      <dd style={ddStyle}>
                        <span style={selected.archivedAt ? archivedBadge : activeBadge}>
                          {selected.archivedAt ? 'Archived' : 'Active'}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt style={dtStyle}>Relationships</dt>
                      <dd style={ddStyle}>
                        {relatedGroups.reduce((n, g) => n + g.ids.length, 0)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section style={sectionBlock}>
                  <h3 style={sectionTitleStyle}>
                    Related entities{' '}
                    <span style={{ fontWeight: 400, color: '#64748b' }}>
                      ({relatedGroups.reduce((n, g) => n + g.ids.length, 0)})
                    </span>
                  </h3>
                  {relatedGroups.length === 0 ? (
                    <div style={{ fontSize: 13, color: '#94a3b8' }}>No related entities.</div>
                  ) : (
                    relatedGroups.map((group) => (
                      <div key={group.kind} style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                          {catalogueKindMeta(group.kind).plural} ({group.ids.length})
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {group.ids.map((id) => (
                            <CatalogueEntityChip
                              key={id}
                              kind={group.kind}
                              name={nameById[id]?.name || id.slice(0, 8)}
                              onClick={() => void openDetail({ id, type: group.kind })}
                            />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </section>

                {reverseOrganisations.length ? (
                  <section style={sectionBlock}>
                    <h3 style={sectionTitleStyle}>Organisations ({reverseOrganisations.length})</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {reverseOrganisations.map((org) => (
                        <button key={org.id} type="button" onClick={() => { showOrganisations(true); setSelected(null); setSelectedOrganisation(org.id); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid var(--ng-border, #e2e8f0)', borderRadius: 999, padding: '4px 10px 4px 4px', background: '#f8fafc', cursor: 'pointer' }}>
                          <OrganisationTypeIcon size={12} box={20} />
                          {org.name}
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null}

                {selected.type === 'product' ? (
                  <section style={sectionBlock}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <h3 style={{ ...sectionTitleStyle, margin: 0 }}>
                        Versions <span style={{ fontWeight: 400, color: '#64748b' }}>({versions.length})</span>
                      </h3>
                      {(manageGlobal || selected.capabilities?.canEdit) && !selected.archivedAt ? (
                        <ActionButton
                          text="Add version"
                          icon={Plus}
                          color="black"
                          onClick={() => {
                            setEditingVersion(null);
                            setVersionModalOpen(true);
                          }}
                        />
                      ) : null}
                    </div>
                    {versions.length === 0 ? (
                      <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 10 }}>No versions recorded.</div>
                    ) : (
                      <div style={{ ...tableCardStyle, marginTop: 10 }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ background: 'var(--ng-surface-muted, #f8fafc)' }}>
                              <th style={thStyle}>Version</th>
                              <th style={thStyle}>Status</th>
                              <th style={thStyle}>Planned</th>
                              <th style={thStyle}>Actual</th>
                              <th style={thStyle}>Activities</th>
                              <th style={{ ...thStyle, width: 72 }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {versions.map((v) => (
                              <tr key={v.id} style={{ borderTop: '1px solid var(--ng-border, #e2e8f0)' }}>
                                <td style={tdStyle}>
                                  <strong>{v.name}</strong>
                                </td>
                                <td style={tdStyle}>{v.status}</td>
                                <td style={tdStyle}>{formatDate(v.plannedReleaseDate)}</td>
                                <td style={tdStyle}>{formatDate(v.actualReleaseDate)}</td>
                                <td style={tdStyle}>
                                  {versionActivityTotals[v.id] !== undefined
                                    ? versionActivityTotals[v.id]
                                    : '—'}
                                </td>
                                <td style={tdStyle}>
                                  {(manageGlobal || selected.capabilities?.canEdit) && (
                                    <button
                                      type="button"
                                      style={iconBtnStyle}
                                      title="Edit version"
                                      onClick={() => {
                                        setEditingVersion(v);
                                        setVersionModalOpen(true);
                                      }}
                                    >
                                      <Edit3 size={14} />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ) : null}

                <section style={sectionBlock}>
                  <h3 style={sectionTitleStyle}>
                    Associated workspaces{' '}
                    <span style={{ fontWeight: 400, color: '#64748b' }}>
                      ({selected.workspaces?.length || 0})
                    </span>
                  </h3>
                  {!selected.workspaces?.length ? (
                    <div style={{ fontSize: 13, color: '#94a3b8' }}>No associated workspaces.</div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {selected.workspaces.map((ws) => (
                        <span key={ws.id} style={wsBadge}>
                          <Users size={12} /> {ws.name}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <section style={sectionBlock}>
                  <h3 style={sectionTitleStyle}>Related activities</h3>
                  <EntityActivityPreview kind={selected.type} entityId={selected.id} />
                </section>
              </>
            )}
        </CatalogueSheet>
      ) : null}

      <CatalogueEntityFormModal
        open={modalOpen}
        kind={editing?.type || tab}
        initial={
          editing
            ? {
                id: editing.id,
                name: editing.name,
                description: editing.description || '',
                ownerUserId: editing.ownerUserId,
              }
            : null
        }
        directoryUsers={directoryUsers}
        saving={saving}
        onClose={() => setModalOpen(false)}
        onSubmit={onSubmitForm}
      />

      <CatalogueVersionFormModal
        open={versionModalOpen}
        initial={editingVersion}
        saving={versionSaving}
        onClose={() => {
          setVersionModalOpen(false);
          setEditingVersion(null);
        }}
        onSubmit={onSubmitVersion}
      />
    </div>
  );
}

const pageStyle: CSSProperties = {
  padding: '20px 24px 40px',
  width: '100%',
  maxWidth: 'none',
  boxSizing: 'border-box',
};

const headerStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 16,
  marginBottom: 16,
  flexWrap: 'wrap',
};

const typeViewRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  flexWrap: 'wrap',
  marginBottom: 16,
  paddingTop: 12,
  borderTop: '1px solid var(--ng-border, #e2e8f0)',
};

const filtersRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: 12,
  flexWrap: 'wrap',
  marginBottom: 16,
};

const searchWrapStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  padding: '8px 10px',
  minWidth: 220,
  flex: '1 1 280px',
  maxWidth: 420,
  background: 'var(--ng-surface, #fff)',
};

const searchInputStyle: CSSProperties = {
  border: 'none',
  outline: 'none',
  flex: 1,
  fontSize: 14,
  background: 'transparent',
  fontFamily: 'inherit',
};

const selectLabelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 12,
  fontWeight: 600,
  color: '#64748b',
};

const selectStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 13,
  fontFamily: 'inherit',
  background: 'var(--ng-surface, #fff)',
  minWidth: 140,
};

const clearFiltersBtn: CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: '#64748b',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  padding: '8px 0',
  fontFamily: 'inherit',
};





const activityLinkStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  margin: 0,
  cursor: 'pointer',
  fontFamily: 'inherit',
  fontSize: 12,
  fontWeight: 600,
  color: 'inherit',
  textAlign: 'left',
  textDecoration: 'underline',
  textUnderlineOffset: 3,
};



const descEllipsis: CSSProperties = {
  fontSize: 12,
  color: 'var(--ng-text-muted, #64748b)',
  maxWidth: 520,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const iconBtnStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 6,
  borderRadius: 8,
  cursor: 'pointer',
  color: '#64748b',
  display: 'inline-flex',
  alignItems: 'center',
};

const errorBannerStyle: CSSProperties = {
  background: '#fef2f2',
  color: '#b91c1c',
  padding: '10px 12px',
  borderRadius: 8,
  marginBottom: 12,
  fontSize: 13,
};





const sectionBlock: CSSProperties = {
  marginTop: 24,
};

const sectionTitleStyle: CSSProperties = {
  margin: '0 0 10px',
  fontSize: 14,
  fontWeight: 700,
};

const overviewGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '14px 20px',
  margin: 0,
};

const dtStyle: CSSProperties = {
  fontSize: 12,
  color: '#64748b',
  margin: 0,
};

const ddStyle: CSSProperties = {
  margin: '4px 0 0',
  fontSize: 14,
  fontWeight: 600,
};

const exampleBadgeStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: 0.2,
  color: 'var(--ng-text-muted, #64748b)',
  background: 'var(--ng-surface-muted, #f1f5f9)',
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 4,
  padding: '1px 6px',
  whiteSpace: 'nowrap',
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

const archivedBadge: CSSProperties = {
  ...activeBadge,
  background: '#f1f5f9',
  color: '#64748b',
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
