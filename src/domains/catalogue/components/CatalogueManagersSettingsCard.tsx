import { Sparkles, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import { showNotice } from '../../../shared/components/notice';
import {
  deleteCatalogueEditorForKind,
  generateStarterSample,
  getStarterSampleStatus,
  listCatalogueEditorsSummary,
  listCatalogueEntities,
  putCatalogueEditor,
  putCatalogueKindManager,
  type CatalogueEntity,
  type CatalogueManagerSummary,
} from '../api/catalogue.api';
import CatalogueEntityChip from './CatalogueEntityChip';
import CatalogueEntitySinglePicker from './CatalogueEntitySinglePicker';
import { catalogueKindMeta } from './CatalogueTypeIcon';
import GenerateStarterCatalogueModal from './GenerateStarterCatalogueModal';

type ManagerKind = 'product' | 'service';

type Props = {
  isReadOnly: boolean;
};

const PAGE_SIZE = 10;

export default function CatalogueManagersSettingsCard({ isReadOnly }: Props) {
  const [kind, setKind] = useState<ManagerKind>('product');
  const [entities, setEntities] = useState<CatalogueEntity[]>([]);
  /** null = All */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [summary, setSummary] = useState<CatalogueManagerSummary[]>([]);
  const [totalEntityCount, setTotalEntityCount] = useState(0);
  const [canManage, setCanManage] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);
  const [pickUserId, setPickUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(0);
  const [canGenerateSample, setCanGenerateSample] = useState(false);
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [pendingRemove, setPendingRemove] = useState<CatalogueManagerSummary | null>(null);
  const [removing, setRemoving] = useState(false);

  const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL as string;

  const loadEntities = useCallback(async (k: ManagerKind) => {
    const res = await listCatalogueEntities(k, { status: 'active', pageSize: 100 });
    setEntities(res.items);
    setSelectedId(null);
  }, []);

  const loadManagers = useCallback(async (k: ManagerKind) => {
    const res = await listCatalogueEditorsSummary(k);
    setSummary(res.items || []);
    setTotalEntityCount(res.totalEntityCount ?? 0);
    setCanManage(Boolean(res.canManageEditors));
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch(`${apiBase()}/api/system/users?lifecycle=all`, { credentials: 'include' });
    if (!res.ok) return;
    const data = await res.json();
    const list = Array.isArray(data) ? data : data?.users || data?.items || [];
    setDirectoryUsers(
      list.map((u: any) => ({
        id: String(u.id),
        email: String(u.email || ''),
        fullName: u.fullName || undefined,
        avatarFileId: u.avatarFileId ?? null,
      })),
    );
  }, []);

  const loadSampleStatus = useCallback(async () => {
    try {
      const status = await getStarterSampleStatus();
      setCanGenerateSample(Boolean(status.canGenerate));
    } catch {
      setCanGenerateSample(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadEntities(kind), loadUsers(), loadSampleStatus()]);
      await loadManagers(kind);
    } catch (e: unknown) {
      showNotice({
        variant: 'warning',
        message: e instanceof Error ? e.message : 'Failed to load catalogue managers',
      });
    } finally {
      setLoading(false);
    }
  }, [kind, loadEntities, loadUsers, loadSampleStatus, loadManagers]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setPage(0);
  }, [kind, selectedId]);

  const visibleRows = useMemo(() => {
    if (!selectedId) return summary;
    return summary.filter((row) => row.isKindWide || row.managedEntityIds.includes(selectedId));
  }, [summary, selectedId]);

  const assignedIds = useMemo(() => {
    if (!selectedId) return new Set(summary.map((e) => e.userId));
    return new Set(visibleRows.map((e) => e.userId));
  }, [selectedId, summary, visibleRows]);

  const selectableUsers = useMemo(
    () => directoryUsers.filter((u) => u.id && !assignedIds.has(u.id)),
    [directoryUsers, assignedIds],
  );

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const pageRows = visibleRows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1));
  }, [page, pageCount]);

  const addManager = async () => {
    if (!pickUserId || isReadOnly || !canManage) return;
    try {
      setBusy(true);
      if (!selectedId) {
        await putCatalogueKindManager(kind, pickUserId);
      } else {
        await putCatalogueEditor(kind, selectedId, pickUserId);
      }
      setPickUserId(null);
      await loadManagers(kind);
      showNotice({ variant: 'info', message: 'Manager added' });
    } catch (e: unknown) {
      showNotice({ variant: 'warning', message: e instanceof Error ? e.message : 'Add failed' });
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!pendingRemove || isReadOnly || !canManage) return;
    setRemoving(true);
    try {
      await deleteCatalogueEditorForKind(kind, pendingRemove.userId);
      setPendingRemove(null);
      await loadManagers(kind);
      showNotice({ variant: 'info', message: 'Manager removed' });
    } catch (e: unknown) {
      showNotice({ variant: 'warning', message: e instanceof Error ? e.message : 'Remove failed' });
    } finally {
      setRemoving(false);
    }
  };

  const onGenerateSample = async () => {
    if (isReadOnly || !canManage || !canGenerateSample) return;
    setSampleModalOpen(true);
    setSampleLoading(true);
    setSampleError(null);
    try {
      await generateStarterSample();
      setCanGenerateSample(false);
      await loadEntities(kind);
      await loadManagers(kind);
      showNotice({ variant: 'info', message: 'Sample catalogue generated' });
    } catch (e: unknown) {
      setSampleError(e instanceof Error ? e.message : 'Generate failed');
    } finally {
      setSampleLoading(false);
    }
  };

  const kindLabel = catalogueKindMeta(kind).label;
  const kindPlural = catalogueKindMeta(kind).plural;
  const allTagLabel = `All ${kindPlural.toLowerCase()}`;

  const removeName =
    pendingRemove?.fullName || pendingRemove?.email || pendingRemove?.userId || 'this user';
  const removeAffected = pendingRemove?.isKindWide
    ? [allTagLabel, 'Includes future catalogue items of this type']
    : [
        `${pendingRemove?.managedCount ?? 0} ${
          (pendingRemove?.managedCount ?? 0) === 1 ? kindLabel.toLowerCase() : kindPlural.toLowerCase()
        }`,
        ...(pendingRemove?.managedNames || []).slice(0, 8),
      ];

  return (
    <div style={cardStyle} data-testid="catalogue-managers-settings">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Users size={18} color="#2563eb" />
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 650 }}>Catalogue managers</h3>
      </div>
      <p style={{ margin: '8px 0 14px', fontSize: 13, color: '#64748b' }}>
        Assign organisation editors who can update Products and Services (and their relationships). Admins always retain
        full catalogue control.
      </p>

      {loading ? (
        <div style={{ fontSize: 13, color: '#64748b' }}>Loading…</div>
      ) : (
        <>
          <div style={tabsRowStyle}>
            <SegmentedTabs
              aria-label="Catalogue manager type"
              value={kind}
              onChange={(v) => setKind(v as ManagerKind)}
              items={[
                { value: 'product', label: 'Products', icon: catalogueKindMeta('product').icon },
                { value: 'service', label: 'Services', icon: catalogueKindMeta('service').icon },
              ]}
            />
            {!isReadOnly && canManage && canGenerateSample ? (
              <ActionButton
                text="Generate sample"
                icon={Sparkles}
                color="gray"
                enabled={!busy && !sampleLoading}
                onClick={() => void onGenerateSample()}
              />
            ) : null}
          </div>

          <div style={twoColStyle}>
            <div style={leftColStyle}>
              <div style={{ fontSize: 12, fontWeight: 650, color: '#64748b', marginBottom: 8 }}>
                {kindLabel} filter
              </div>
              <CatalogueEntitySinglePicker
                kind={kind}
                entities={entities}
                value={selectedId}
                onChange={setSelectedId}
                allowAll
                allLabel={`All ${kindPlural}`}
                placeholder={`Select ${kindLabel.toLowerCase()}…`}
              />

              <div style={{ marginTop: 16, fontSize: 12, fontWeight: 650, color: '#64748b', marginBottom: 8 }}>
                Add manager
              </div>
              {!isReadOnly && canManage ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <UserSelector
                    users={selectableUsers}
                    value={pickUserId}
                    onChange={(v) => setPickUserId(typeof v === 'string' ? v : null)}
                    allowClear
                    placeholder="Select user…"
                  />
                  <ActionButton
                    text="Add manager"
                    color="black"
                    enabled={Boolean(pickUserId) && !busy}
                    onClick={() => void addManager()}
                  />
                  {!selectedId ? (
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>
                      With All selected, the user becomes a manager of every current and future{' '}
                      {kindPlural.toLowerCase()}.
                    </div>
                  ) : null}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {isReadOnly
                    ? 'Read-only for Admin role on this page.'
                    : 'Only System Admin / Admin can manage catalogue editors.'}
                </div>
              )}
            </div>

            <div style={rightColStyle}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 650 }}>
                  Managers
                  <span style={{ fontWeight: 400, color: '#64748b' }}> ({visibleRows.length})</span>
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  {selectedId
                    ? entities.find((e) => e.id === selectedId)?.name || kindLabel
                    : `All ${kindPlural}`}
                </div>
              </div>

              <div style={tableCardStyle}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ background: 'var(--ng-surface-muted, #f8fafc)' }}>
                      <th style={thStyle}>Manager</th>
                      <th style={thStyle}>Manages</th>
                      <th style={thStyle}>Details</th>
                      <th style={{ ...thStyle, width: 56 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={emptyCellStyle}>
                          No managers assigned.
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((row) => {
                        const count = row.isKindWide ? totalEntityCount : row.managedCount;
                        return (
                          <tr key={row.userId} style={{ borderTop: '1px solid var(--ng-border, #f1f5f9)' }}>
                            <td style={tdStyle}>
                              <div style={{ fontWeight: 600 }}>{row.fullName || row.email || row.userId}</div>
                              {row.email && row.fullName ? (
                                <div style={{ fontSize: 12, color: '#64748b' }}>{row.email}</div>
                              ) : null}
                            </td>
                            <td style={tdStyle}>
                              <span style={countBadge}>
                                {count} {count === 1 ? kindLabel.toLowerCase() : kindPlural.toLowerCase()}
                              </span>
                            </td>
                            <td style={tdStyle}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {row.isKindWide ? (
                                  <span style={allTagStyle}>{allTagLabel}</span>
                                ) : (
                                  row.managedNames.map((name) => (
                                    <CatalogueEntityChip key={`${row.userId}-${name}`} kind={kind} name={name} compact />
                                  ))
                                )}
                              </div>
                            </td>
                            <td style={tdStyle}>
                              {!isReadOnly && canManage ? (
                                <button
                                  type="button"
                                  title="Remove manager"
                                  style={iconBtn}
                                  disabled={busy || removing}
                                  onClick={() => setPendingRemove(row)}
                                >
                                  <X size={15} />
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {visibleRows.length > PAGE_SIZE ? (
                <div style={pagerStyle}>
                  <button
                    type="button"
                    style={pagerBtn}
                    disabled={page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    Page {page + 1} / {pageCount}
                  </span>
                  <button
                    type="button"
                    style={pagerBtn}
                    disabled={page >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </>
      )}

      <GenerateStarterCatalogueModal
        open={sampleModalOpen}
        loading={sampleLoading}
        error={sampleError}
        onClose={() => {
          if (!sampleLoading) setSampleModalOpen(false);
        }}
      />

      <ConfirmActionModal
        open={Boolean(pendingRemove)}
        title={`Remove ${kindLabel.toLowerCase()} manager?`}
        message={
          <>
            Remove manager permissions for <strong>{removeName}</strong> across {kindPlural.toLowerCase()}?
          </>
        }
        subtitle="This does not delete the user account. They will lose edit access for the affected catalogue items."
        warningBullets={removeAffected}
        confirmLabel="Remove manager"
        cancelLabel="Cancel"
        loading={removing}
        onCancel={() => !removing && setPendingRemove(null)}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  );
}

const cardStyle: CSSProperties = {
  marginTop: 16,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 12,
  padding: 16,
  background: 'var(--ng-surface, #fff)',
};

const tabsRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  flexWrap: 'wrap',
};

const twoColStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(240px, 320px) minmax(0, 1fr)',
  gap: 16,
  marginTop: 14,
  alignItems: 'start',
};

const leftColStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  padding: 14,
  background: 'var(--ng-surface-muted, #f8fafc)',
};

const rightColStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  padding: 14,
  background: 'var(--ng-surface, #fff)',
  minWidth: 0,
};

const tableCardStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 8,
  overflow: 'hidden',
};

const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '8px 10px',
  fontSize: 11,
  fontWeight: 650,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: 0.3,
};

const tdStyle: CSSProperties = {
  padding: '10px',
  verticalAlign: 'top',
};

const emptyCellStyle: CSSProperties = {
  padding: 16,
  textAlign: 'center',
  color: '#94a3b8',
  fontSize: 13,
};

const countBadge: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  fontSize: 12,
  fontWeight: 600,
  color: '#334155',
  background: 'var(--ng-surface-muted, #f1f5f9)',
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 999,
  padding: '2px 8px',
};

const allTagStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  fontSize: 12,
  fontWeight: 600,
  color: '#1d4ed8',
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  borderRadius: 999,
  padding: '3px 10px',
};

const iconBtn: CSSProperties = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: '#64748b',
  display: 'inline-flex',
  padding: 6,
};

const pagerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 10,
  marginTop: 10,
};

const pagerBtn: CSSProperties = {
  border: '1px solid #e2e8f0',
  background: '#fff',
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};
