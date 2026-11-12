import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import WorkspaceSelector, {
  type WorkspaceSelectorOption,
} from '../../../shared/components/WorkspaceSelector';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';
import {
  getCatalogueEntity,
  listCatalogueEntities,
  type CatalogueEntity,
  type CatalogueKind,
  type CatalogueRelations,
} from '../api/catalogue.api';
import CatalogueRelationPicker from './CatalogueRelationPicker';
import CatalogueTypeIcon, { catalogueKindMeta } from './CatalogueTypeIcon';

export type CatalogueEntityFormValues = {
  name: string;
  description: string;
  ownerUserId: string | null;
  relations: CatalogueRelations;
  previousRelations: CatalogueRelations;
  /** NG-759-P12 — create only: optional workspace associations */
  workspaceIds?: string[];
};

type Props = {
  open: boolean;
  kind: CatalogueKind;
  initial?: { id?: string; name: string; description: string; ownerUserId?: string | null } | null;
  /** NG-759-P17 — preselect workspaces on create (e.g. current workspace settings). */
  initialWorkspaceIds?: string[];
  saving?: boolean;
  directoryUsers: UserSelectorOption[];
  onClose: () => void;
  onSubmit: (values: CatalogueEntityFormValues) => void | Promise<void>;
};

const KIND_LABEL: Record<CatalogueKind, string> = {
  product: 'Product',
  service: 'Service',
  component: 'Component',
};

function emptyRelations(): CatalogueRelations {
  return { products: [], services: [], components: [] };
}

export default function CatalogueEntityFormModal({
  open,
  kind,
  initial,
  initialWorkspaceIds,
  saving,
  directoryUsers,
  onClose,
  onSubmit,
}: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null);
  const [relations, setRelations] = useState<CatalogueRelations>(emptyRelations());
  const [previousRelations, setPreviousRelations] = useState<CatalogueRelations>(emptyRelations());
  const [candidates, setCandidates] = useState<{
    products: CatalogueEntity[];
    services: CatalogueEntity[];
    components: CatalogueEntity[];
  }>({ products: [], services: [], components: [] });
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workspaceOptions, setWorkspaceOptions] = useState<WorkspaceSelectorOption[]>([]);
  const [workspaceIds, setWorkspaceIds] = useState<string[]>([]);

  const handleClose = useCallback(() => {
    if (!saving) onClose();
  }, [onClose, saving]);

  useCancelOnEscape(open, handleClose);

  const preselectedWorkspaceKey = (initialWorkspaceIds || []).map(String).filter(Boolean).sort().join(',');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setName(initial?.name || '');
      setDescription(initial?.description || '');
      setOwnerUserId(initial?.ownerUserId ?? null);
      setError(null);
      setWorkspaceIds(
        !initial?.id && preselectedWorkspaceKey
          ? preselectedWorkspaceKey.split(',')
          : [],
      );
      setLoadingMeta(true);
      try {
        const [products, services, components] = await Promise.all([
          listCatalogueEntities('product', { status: 'active', pageSize: 100 }),
          listCatalogueEntities('service', { status: 'active', pageSize: 100 }),
          listCatalogueEntities('component', { status: 'active', pageSize: 100 }),
        ]);
        if (cancelled) return;
        setCandidates({
          products: products.items.filter((e) => e.id !== initial?.id),
          services: services.items.filter((e) => e.id !== initial?.id),
          components: components.items.filter((e) => e.id !== initial?.id),
        });

        if (!initial?.id) {
          try {
            const base = ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
            const res = await fetch(`${base}/api/workspaces?lifecycle=all`, { credentials: 'include' });
            const data = await res.json().catch(() => ({}));
            const items = Array.isArray((data as any).items)
              ? (data as any).items
              : Array.isArray(data)
                ? data
                : [];
            if (!cancelled) {
              setWorkspaceOptions(
                items
                  .map(
                    (w: any): WorkspaceSelectorOption => ({
                      id: String(w.id),
                      name: String(w.name || w.slug || w.id),
                      slug: String(w.slug || ''),
                      type: String(w.type || 'CUSTOM'),
                    }),
                  )
                  .sort((a: WorkspaceSelectorOption, b: WorkspaceSelectorOption) =>
                    a.name.localeCompare(b.name),
                  ),
              );
            }
          } catch {
            if (!cancelled) setWorkspaceOptions([]);
          }
        } else if (!cancelled) {
          setWorkspaceOptions([]);
        }

        if (initial?.id) {
          const full = await getCatalogueEntity(kind, initial.id);
          if (cancelled) return;
          const rel: CatalogueRelations = {
            products: full.relationships?.products || [],
            services: full.relationships?.services || [],
            components: full.relationships?.components || [],
          };
          setRelations(rel);
          setPreviousRelations({
            products: [...(rel.products || [])],
            services: [...(rel.services || [])],
            components: [...(rel.components || [])],
          });
          setName(full.name);
          setDescription(full.description || '');
          setOwnerUserId(full.ownerUserId ?? null);
        } else {
          const empty = emptyRelations();
          setRelations(empty);
          setPreviousRelations(empty);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load relationship options');
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, kind, initial?.id, preselectedWorkspaceKey]);

  if (!open) return null;

  const isEdit = Boolean(initial?.id);
  const title = isEdit ? `Edit ${KIND_LABEL[kind]}` : `Create ${KIND_LABEL[kind]}`;

  const setBucket = (bucket: keyof CatalogueRelations, ids: string[]) => {
    setRelations((current) => ({ ...current, [bucket]: ids }));
  };

  return (
    <div style={overlayStyle} role="dialog" aria-modal="true" aria-labelledby="catalogue-entity-form-title">
      <div style={panelStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
          <CatalogueTypeIcon kind={kind} size={20} box={40} />
          <div>
            <h2 id="catalogue-entity-form-title" style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
              {title}
            </h2>
            <p style={{ margin: '4px 0 0', color: 'var(--ng-text-muted, #64748b)', fontSize: 13 }}>
              {isEdit
                ? 'Update catalogue information and relationships.'
                : `Add a shared ${catalogueKindMeta(kind).label.toLowerCase()} to the organisational catalogue.`}
            </p>
          </div>
        </div>
        <label style={labelStyle}>
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={inputStyle}
            autoFocus
            maxLength={120}
          />
        </label>
        <label style={{ ...labelStyle, marginTop: 12 }}>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }}
            maxLength={2000}
          />
        </label>
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Owner</div>
          <UserSelector
            users={directoryUsers}
            value={ownerUserId}
            onChange={(v) => setOwnerUserId(typeof v === 'string' ? v : null)}
            allowClear
            placeholder="Select owner…"
          />
        </div>

        {loadingMeta ? (
          <p style={{ fontSize: 12, color: '#64748b', marginTop: 12 }}>Loading relationship options…</p>
        ) : (
          <>
            {(kind === 'service' || kind === 'component') && (
              <CatalogueRelationPicker
                title="Related Products"
                description={
                  kind === 'service'
                    ? 'Optional products delivered by this service.'
                    : 'Products that reuse this component.'
                }
                entities={candidates.products}
                selected={relations.products || []}
                onChange={(ids) => setBucket('products', ids)}
                placeholder="Search products…"
                optionKind="product"
              />
            )}

            {kind === 'product' && (
              <CatalogueRelationPicker
                title="Related Services"
                description="Services that deliver or support this product."
                entities={candidates.services}
                selected={relations.services || []}
                onChange={(ids) => setBucket('services', ids)}
                placeholder="Search services…"
                optionKind="service"
              />
            )}

            {kind === 'component' && (
              <CatalogueRelationPicker
                title="Related Services"
                description="Services that reuse this component."
                entities={candidates.services}
                selected={relations.services || []}
                onChange={(ids) => setBucket('services', ids)}
                placeholder="Search services…"
                optionKind="service"
              />
            )}

            {(kind === 'product' || kind === 'service') && (
              <CatalogueRelationPicker
                title="Components"
                description={`Select reusable components associated with this ${kind}.`}
                entities={candidates.components}
                selected={relations.components || []}
                onChange={(ids) => setBucket('components', ids)}
                placeholder="Search components…"
                optionKind="component"
              />
            )}
          </>
        )}

        {!isEdit ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Associated Workspaces (optional)</div>
            <WorkspaceSelector
              workspaces={workspaceOptions}
              value={workspaceIds}
              onChange={setWorkspaceIds}
              placeholder="Search and select Workspaces…"
              multiple
              allowClear
              maxResults={50}
            />
          </div>
        ) : null}

        {error ? <div style={{ color: '#b91c1c', marginTop: 10, fontSize: 13 }}>{error}</div> : null}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={handleClose} />
          <ActionButton
            text={saving ? 'Saving…' : isEdit ? 'Save' : 'Create'}
            color="black"
            enabled={!saving && Boolean(name.trim()) && !loadingMeta}
            onClick={() => {
              void (async () => {
                try {
                  setError(null);
                  await onSubmit({
                    name: name.trim(),
                    description: description.trim(),
                    ownerUserId,
                    relations,
                    previousRelations,
                    workspaceIds: isEdit ? undefined : workspaceIds,
                  });
                } catch (e: unknown) {
                  setError(e instanceof Error ? e.message : 'Save failed');
                }
              })();
            }}
          />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'center',
  zIndex: 1000,
  padding: 'min(48px, 6vh) 16px',
  overflowY: 'auto',
};

const panelStyle: CSSProperties = {
  width: '100%',
  maxWidth: 560,
  // Grow with open relation pickers; only scroll the page overlay if taller than viewport.
  height: 'auto',
  maxHeight: 'none',
  overflow: 'visible',
  background: 'var(--ng-surface, #fff)',
  borderRadius: 12,
  padding: 20,
  boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
  marginBottom: 24,
};

const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  fontWeight: 500,
  color: 'var(--ng-text, #0f172a)',
};

const inputStyle: CSSProperties = {
  border: '1px solid var(--ng-border, #e2e8f0)',
  borderRadius: 8,
  padding: '8px 10px',
  fontSize: 14,
  fontFamily: 'inherit',
  background: 'var(--ng-input-bg, #fff)',
  color: 'inherit',
};

