import './catalogue-association.css';
import { Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  attachWorkspaceCatalogue,
  createCatalogueEntity,
  detachWorkspaceCatalogue,
  listCatalogueEntities,
  listWorkspaceCatalogue,
  syncCatalogueRelationships,
  type CatalogueEntity,
  type CatalogueKind,
  type WorkspaceCatalogueRow,
} from '../../catalogue/api/catalogue.api';
import CatalogueEntityFormModal, {
  type CatalogueEntityFormValues,
} from '../../../shared/components/CatalogueEntityFormModal';
import CatalogueTypeIcon, { catalogueKindMeta } from '../../../shared/components/CatalogueTypeIcon';
import ActionButton from '../../../shared/components/ActionButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import { showToast } from '../../../shared/components/toast';

type Props = {
  workspaceId: string;
  readOnly?: boolean;
};

type SectionKind = CatalogueKind;

type PendingRemove = {
  kind: SectionKind;
  row: WorkspaceCatalogueRow;
};

const PAGE_SIZE = 5;

function ownerLabel(row: WorkspaceCatalogueRow): string {
  if (row.owner?.fullName) return row.owner.fullName;
  if (row.owner?.email) return row.owner.email;
  return '—';
}

export default function WorkspaceCatalogueSettingsPanel({ workspaceId, readOnly }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <p style={{ margin: 0, fontSize: 13, color: '#667085', maxWidth: 820, lineHeight: 1.55 }}>
        Attach shared catalogue Products, Services, and Components to this workspace. Removing an association does not
        delete the global entity. Components may also appear through Product/Service inheritance.
      </p>
      <CatalogueSection workspaceId={workspaceId} kind="product" readOnly={readOnly} />
      <CatalogueSection workspaceId={workspaceId} kind="service" readOnly={readOnly} />
      <CatalogueSection workspaceId={workspaceId} kind="component" readOnly={readOnly} />
    </div>
  );
}

function CatalogueSection({
  workspaceId,
  kind,
  readOnly,
}: {
  workspaceId: string;
  kind: SectionKind;
  readOnly?: boolean;
}) {
  const meta = catalogueKindMeta(kind);
  const [attached, setAttached] = useState<WorkspaceCatalogueRow[]>([]);
  const [catalogue, setCatalogue] = useState<CatalogueEntity[]>([]);
  const [loading, setLoading] = useState(true);
  const [leftQ, setLeftQ] = useState('');
  const [leftPage, setLeftPage] = useState(0);
  const [rightPage, setRightPage] = useState(0);
  const [pending, setPending] = useState<PendingRemove | null>(null);
  const [removing, setRemoving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<UserSelectorOption[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const base = ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
        const res = await fetch(`${base}/api/system/users?lifecycle=all`, { credentials: 'include' });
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
          itemsRaw.map((u: any) => ({
            id: String(u.id),
            email: String(u.email || ''),
            fullName: u.fullName || undefined,
            avatarFileId: u.avatarFileId ?? null,
          })),
        );
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ws, global] = await Promise.all([
        listWorkspaceCatalogue(workspaceId, kind),
        listCatalogueEntities(kind, { status: 'active', pageSize: 100 }),
      ]);
      setAttached(ws.items);
      setCatalogue(global.items);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Failed to load catalogue associations' });
      setAttached([]);
      setCatalogue([]);
    } finally {
      setLoading(false);
    }
  }, [workspaceId, kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const attachedIds = useMemo(() => new Set(attached.map((r) => r.entityId)), [attached]);

  const leftFiltered = useMemo(() => {
    const q = leftQ.trim().toLowerCase();
    return catalogue.filter((e) => {
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || (e.description || '').toLowerCase().includes(q);
    });
  }, [catalogue, leftQ]);

  const leftPageCount = Math.max(1, Math.ceil(leftFiltered.length / PAGE_SIZE));
  const leftSlice = leftFiltered.slice(leftPage * PAGE_SIZE, leftPage * PAGE_SIZE + PAGE_SIZE);

  const rightPageCount = Math.max(1, Math.ceil(attached.length / PAGE_SIZE));
  const rightSlice = attached.slice(rightPage * PAGE_SIZE, rightPage * PAGE_SIZE + PAGE_SIZE);

  useEffect(() => {
    setLeftPage(0);
  }, [leftQ, kind]);

  useEffect(() => {
    if (rightPage >= rightPageCount) setRightPage(Math.max(0, rightPageCount - 1));
  }, [rightPage, rightPageCount]);

  const onAttach = async (id: string) => {
    if (readOnly || attachedIds.has(id)) return;
    try {
      await attachWorkspaceCatalogue(workspaceId, kind, id);
      showToast({ variant: 'green', message: `${meta.label} attached` });
      await load();
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Attach failed' });
    }
  };

  const onConfirmRemove = async () => {
    if (!pending) return;
    setRemoving(true);
    try {
      await detachWorkspaceCatalogue(workspaceId, pending.kind, pending.row.entityId);
      showToast({ variant: 'green', message: `${catalogueKindMeta(pending.kind).label} removed from workspace` });
      setPending(null);
      await load();
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Remove failed' });
    } finally {
      setRemoving(false);
    }
  };

  const removeTitle = pending
    ? `Remove ${catalogueKindMeta(pending.kind).label} from Workspace?`
    : '';
  const removeMessage = pending
    ? pending.row.activityCount > 0
      ? `${pending.row.name} is referenced by ${pending.row.activityCount} Activities in this Workspace.`
      : `Remove ${pending.row.name} from this Workspace?`
    : '';
  const removeSubtitle = pending
    ? pending.row.activityCount > 0
      ? 'Removing this association will prevent new selections, but existing Activities will retain their historical references. The entity will not be deleted and will remain available in the global catalogue.'
      : 'The entity will remain available in the global catalogue. This action does not delete it.'
    : undefined;
  const removeBullets =
    pending && kind === 'component' && pending.row.remainsViaInheritance
      ? ['Direct association will be removed; component remains available via Product/Service inheritance.']
      : pending && pending.row.activityCount > 0
        ? [
            `${pending.row.activityCount} activity reference(s) preserved`,
            'No activity records modified',
            'Global entity not deleted',
          ]
        : [];

  const onCreate = async (values: CatalogueEntityFormValues) => {
    setCreating(true);
    try {
      const created = await createCatalogueEntity(kind, {
        name: values.name,
        description: values.description,
        ownerUserId: values.ownerUserId,
        workspaceIds: values.workspaceIds?.length ? values.workspaceIds : [workspaceId],
      });
      await syncCatalogueRelationships(kind, created.id, values.relations, values.previousRelations);
      showToast({ variant: 'green', message: `${meta.label} created` });
      setCreateOpen(false);
      await load();
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Create failed' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <section style={sectionCardStyle}>
      <div style={sectionHeaderRowStyle}>
        <h3 style={{ ...sectionHeadingStyle, margin: 0 }}>{meta.plural}</h3>
        {!readOnly ? (
          <ActionButton
            text={`Create ${meta.label.toLowerCase()}`}
            icon={Plus}
            color="black"
            onClick={() => setCreateOpen(true)}
          />
        ) : null}
      </div>
      <AssociationTable {...{kind,meta,leftQ,setLeftQ,loading,leftPage,setLeftPage,rightPage,setRightPage,leftPageCount,rightPageCount,leftSlice,rightSlice,attachedIds,readOnly}}
        icon={<CatalogueTypeIcon kind={kind} size={13} box={24}/>} details={ownerLabel}
        onAttach={id=>void onAttach(id)} onRemove={row=>setPending({kind,row})}/>
      <ConfirmActionModal
        open={Boolean(pending)}
        title={removeTitle}
        message={removeMessage}
        subtitle={removeSubtitle}
        warningBullets={removeBullets}
        confirmLabel="Remove from Workspace"
        cancelLabel="Cancel"
        loading={removing}
        onCancel={() => !removing && setPending(null)}
        onConfirm={() => void onConfirmRemove()}
      />

      <CatalogueEntityFormModal
        open={createOpen}
        kind={kind}
        saving={creating}
        directoryUsers={directoryUsers}
        initialWorkspaceIds={[workspaceId]}
        onClose={() => !creating && setCreateOpen(false)}
        onSubmit={onCreate}
      />
    </section>
  );
}

export function AssociationTable<T extends Pick<WorkspaceCatalogueRow,'entityId'|'name'|'archivedAt'|'activityCount'|'canRemoveDirect'|'source'>>({
  kind,meta,leftQ,setLeftQ,loading,leftPage,setLeftPage,rightPage,setRightPage,leftPageCount,rightPageCount,leftSlice,rightSlice,attachedIds,readOnly,icon,details,onAttach,onRemove
}:{
  kind:SectionKind|'organisation';meta:{plural:string};leftQ:string;setLeftQ:(v:string)=>void;loading:boolean;
  leftPage:number;rightPage:number;leftPageCount:number;rightPageCount:number;setLeftPage:(v:number)=>void;setRightPage:(v:number)=>void;
  leftSlice:{id:string;name:string}[];rightSlice:T[];attachedIds:Set<string>;readOnly?:boolean;
  icon:React.ReactNode;details:(row:T)=>React.ReactNode;onAttach:(id:string)=>void;onRemove:(row:T)=>void;
}){
  return (
      <div className="catalogue-association" style={twoColStyle}>
        <aside style={leftColStyle}>
          <div style={searchWrapStyle}>
            <Search size={14} color="#64748b" />
            <input
              value={leftQ}
              onChange={(e) => setLeftQ(e.target.value)}
              placeholder={`Search ${meta.plural.toLowerCase()}…`}
              style={searchInputStyle}
            />
          </div>
          {loading ? (
            <p style={mutedStyle}>Loading…</p>
          ) : leftSlice.length === 0 ? (
            <p style={mutedStyle}>No catalogue matches.</p>
          ) : (
            <ul style={listStyle}>
              {leftSlice.map((entity) => {
                const already = attachedIds.has(entity.id);
                return (
                  <li key={entity.id} style={listItemStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                      {icon}
                      <span style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {entity.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      title={already ? 'Already attached' : readOnly ? 'View only' : 'Attach'}
                      disabled={already || readOnly}
                      style={{
                        ...iconBtnStyle,
                        opacity: already || readOnly ? 0.35 : 1,
                        cursor: already || readOnly ? 'not-allowed' : 'pointer',
                      }}
                      onClick={() => void onAttach(entity.id)}
                    >
                      <Plus size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Pager page={leftPage} pageCount={leftPageCount} onChange={setLeftPage} />
        </aside>

        <div style={rightColStyle}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--ng-border, #e2e8f0)' }}>
                <th style={thStyle}>Name</th>
                {kind === 'component' ? <th style={thStyle}>Source</th> : null}
                <th style={thStyle}>Status</th>
                {kind!=='organisation'&&<th style={thStyle}>Activities</th>}
                <th style={thStyle}>{kind==='organisation'?'Customers':'Owner'}</th>
                <th style={{ ...thStyle, width: 72 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={kind === 'component' ? 6 : 5} style={emptyCellStyle}>
                    Loading…
                  </td>
                </tr>
              ) : rightSlice.length === 0 ? (
                <tr>
                  <td colSpan={kind === 'component' ? 6 : 5} style={emptyCellStyle}>
                    No {meta.plural.toLowerCase()} attached yet.
                  </td>
                </tr>
              ) : (
                rightSlice.map((row) => {
                  const canRemove =
                    !readOnly && (kind !== 'component' || row.canRemoveDirect !== false);
                  return (
                    <tr key={row.entityId} style={{ borderBottom: '1px solid var(--ng-border, #f1f5f9)' }}>
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {icon}
                          <span style={{ fontWeight: 600 }}>{row.name}</span>
                        </div>
                      </td>
                      {kind === 'component' ? (
                        <td style={{ ...tdStyle, fontSize: 12, color: '#64748b' }}>{row.source || '—'}</td>
                      ) : null}
                      <td style={tdStyle}>
                        <span style={row.archivedAt ? archivedBadge : activeBadge}>
                          {row.archivedAt ? 'Archived' : 'Active'}
                        </span>
                      </td>
                      {kind!=='organisation'&&<td style={tdStyle}>{row.activityCount}</td>}
                      <td style={tdStyle}>{details(row)}</td>
                      <td style={tdStyle}>
                        <button
                          type="button"
                          title={
                            canRemove
                              ? 'Remove from workspace'
                              : kind === 'component'
                                ? 'Inherited via Product/Service — cannot remove independently'
                                : 'View only'
                          }
                          disabled={!canRemove}
                          style={{
                            ...iconBtnStyle,
                            opacity: canRemove ? 1 : 0.35,
                            cursor: canRemove ? 'pointer' : 'not-allowed',
                          }}
                          onClick={() => canRemove && onRemove(row)}
                        >
                          <X size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <Pager page={rightPage} pageCount={rightPageCount} onChange={setRightPage} />
        </div>
      </div>

  );
}

function Pager({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (p: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10, alignItems: 'center' }}>
      <span style={{ fontSize: 12, color: '#64748b' }}>
        Page {page + 1} / {pageCount}
      </span>
      <ActionButton text="Prev" color="gray" enabled={page > 0} onClick={() => onChange(page - 1)} />
      <ActionButton
        text="Next"
        color="gray"
        enabled={page + 1 < pageCount}
        onClick={() => onChange(page + 1)}
      />
    </div>
  );
}

const sectionCardStyle: CSSProperties = {
  background: 'var(--ng-surface, #fff)',
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 12,
  padding: 16,
};

const sectionHeaderRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  marginBottom: 12,
  flexWrap: 'wrap',
};

const sectionHeadingStyle: CSSProperties = {
  margin: '0 0 12px',
  fontSize: 16,
  fontWeight: 600,
};

const twoColStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(220px, 30%) minmax(0, 1fr)',
  gap: 16,
};

const leftColStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  padding: 12,
  background: '#F9FAFB',
  minHeight: 220,
};

const rightColStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 10,
  padding: 8,
  overflowX: 'auto',
  minHeight: 220,
};

const searchWrapStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 8,
  padding: '6px 8px',
  background: '#fff',
  marginBottom: 10,
};

const searchInputStyle: CSSProperties = {
  border: 'none',
  outline: 'none',
  flex: 1,
  fontSize: 13,
  background: 'transparent',
  fontFamily: 'inherit',
};

const listStyle: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
};

const listItemStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 4px',
  borderRadius: 8,
};

const mutedStyle: CSSProperties = { fontSize: 12, color: '#94a3b8', margin: '12px 0' };

const thStyle: CSSProperties = {
  textAlign: 'left',
  padding: '8px 10px',
  fontSize: 11,
  fontWeight: 600,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: 0.3,
};

const tdStyle: CSSProperties = {
  padding: '10px',
  fontSize: 13,
  verticalAlign: 'middle',
};

const emptyCellStyle: CSSProperties = {
  padding: 24,
  textAlign: 'center',
  color: '#94a3b8',
  fontSize: 13,
};

const iconBtnStyle: CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 4,
  borderRadius: 6,
  color: '#475467',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const activeBadge: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
  fontWeight: 600,
  color: '#027A48',
  background: '#ECFDF3',
  border: '1px solid #A6F4C5',
  borderRadius: 999,
  padding: '2px 8px',
};

const archivedBadge: CSSProperties = {
  ...activeBadge,
  color: '#475467',
  background: '#F2F4F7',
  border: '1px solid #D0D5DD',
};
