/** NG-759 — Products / Services / Components catalogue API client */

export type CatalogueKind = 'product' | 'service' | 'component';
export type CatalogueKindPlural = 'products' | 'services' | 'components';

export type CatalogueOwner = {
  id: string;
  fullName: string | null;
  email: string | null;
};

export type CatalogueWorkspaceRef = {
  id: string;
  name: string;
  slug: string;
};

export type CatalogueRelationCounts = {
  products: number;
  services: number;
  components: number;
};

export type CatalogueActivityCounts = {
  total: number;
  open: number;
  completed: number;
  bindingReady: boolean;
};

export type CatalogueEntity = {
  id: string;
  type: CatalogueKind;
  name: string;
  description: string;
  ownerUserId: string | null;
  owner?: CatalogueOwner | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** NG-759-P14 — sample provenance from first-install seed */
  seedKey?: string | null;
  isSample?: boolean;
  capabilities?: { canEdit: boolean; canManageEditors: boolean };
  relationships?: Record<string, string[]>;
  workspaces?: CatalogueWorkspaceRef[];
  /** NG-759-P11 — list payload */
  relationCounts?: CatalogueRelationCounts;
  activityCounts?: CatalogueActivityCounts;
};

export type ProductVersion = {
  id: string;
  productId: string;
  name: string;
  description: string;
  status: 'PLANNED' | 'RELEASED' | 'ARCHIVED' | string;
  startDate: string | null;
  plannedReleaseDate: string | null;
  actualReleaseDate: string | null;
  archivedAt: string | null;
};

function apiBase(): string {
  return ((window as any)._env_?.REACT_APP_API_BASE_URL as string) || '';
}

function pluralOf(kind: CatalogueKind): CatalogueKindPlural {
  return kind === 'product' ? 'products' : kind === 'service' ? 'services' : 'components';
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as any)?.error || (data as any)?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function listCatalogueEntities(
  kind: CatalogueKind,
  opts?: {
    q?: string;
    status?: 'active' | 'archived' | 'all';
    ownerUserId?: string;
    pageSize?: number;
    cursor?: string;
  },
): Promise<{ items: CatalogueEntity[]; nextCursor: string | null }> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.status) params.set('status', opts.status);
  if (opts?.ownerUserId) params.set('ownerUserId', opts.ownerUserId);
  if (opts?.pageSize) params.set('pageSize', String(opts.pageSize));
  if (opts?.cursor) params.set('cursor', opts.cursor);
  const qs = params.toString();
  return send(`/api/catalogue/${pluralOf(kind)}${qs ? `?${qs}` : ''}`);
}

export async function getCatalogueEntity(kind: CatalogueKind, id: string): Promise<CatalogueEntity> {
  return send(`/api/catalogue/${pluralOf(kind)}/${id}`);
}

export async function createCatalogueEntity(
  kind: CatalogueKind,
  body: { name: string; description?: string; ownerUserId?: string | null; workspaceIds?: string[] },
): Promise<CatalogueEntity & { workspaceAssociation?: { associated: string[]; failed: Array<{ workspaceId: string; error: string }> } }> {
  return send(`/api/catalogue/${pluralOf(kind)}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export type WorkspaceCatalogueOwner = {
  id: string;
  fullName: string | null;
  email: string | null;
};

export type WorkspaceCatalogueRow = {
  entityId: string;
  name: string;
  description: string;
  archivedAt: string | null;
  owner: WorkspaceCatalogueOwner | null;
  activityCount: number;
  attachedAt?: string | null;
  source?: string;
  sources?: string[];
  canRemoveDirect?: boolean;
  remainsViaInheritance?: boolean;
};

export async function listWorkspaceCatalogue(
  workspaceId: string,
  kind: CatalogueKind,
): Promise<{ items: WorkspaceCatalogueRow[] }> {
  const plural = pluralOf(kind);
  const data = await send<any>(`/api/workspaces/${workspaceId}/catalogue/${plural}`);
  const raw = Array.isArray(data?.items) ? data.items : [];
  if (kind === 'product') {
    return {
      items: raw.map((r: any) => ({
        entityId: r.productId || r.product?.id,
        name: r.product?.name || '',
        description: r.product?.description || '',
        archivedAt: r.product?.archivedAt || null,
        owner: r.product?.owner || null,
        activityCount: Number(r.activityCount || 0),
        attachedAt: r.attachedAt || null,
      })),
    };
  }
  if (kind === 'service') {
    return {
      items: raw.map((r: any) => ({
        entityId: r.serviceId || r.service?.id,
        name: r.service?.name || '',
        description: r.service?.description || '',
        archivedAt: r.service?.archivedAt || null,
        owner: r.service?.owner || null,
        activityCount: Number(r.activityCount || 0),
        attachedAt: r.attachedAt || null,
      })),
    };
  }
  return {
    items: raw.map((r: any) => ({
      entityId: r.componentId || r.component?.id || r.id,
      name: r.component?.name || r.name || '',
      description: r.component?.description || r.description || '',
      archivedAt: r.component?.archivedAt || r.archivedAt || null,
      owner: r.component?.owner || r.owner || null,
      activityCount: Number(r.activityCount || 0),
      attachedAt: r.attachedAt || null,
      source: r.source,
      sources: r.sources,
      canRemoveDirect: Boolean(r.canRemoveDirect),
      remainsViaInheritance: Boolean(r.remainsViaInheritance),
    })),
  };
}

export async function attachWorkspaceCatalogue(
  workspaceId: string,
  kind: CatalogueKind,
  entityId: string,
): Promise<void> {
  await send(`/api/workspaces/${workspaceId}/catalogue/${pluralOf(kind)}/${entityId}`, {
    method: 'PUT',
    body: '{}',
  });
}

export async function detachWorkspaceCatalogue(
  workspaceId: string,
  kind: CatalogueKind,
  entityId: string,
): Promise<{
  detached: boolean;
  impactedActivityCount: number;
  remainsViaInheritance?: boolean;
  note?: string;
}> {
  return send(`/api/workspaces/${workspaceId}/catalogue/${pluralOf(kind)}/${entityId}`, {
    method: 'DELETE',
  });
}

export async function updateCatalogueEntity(
  kind: CatalogueKind,
  id: string,
  body: { name?: string; description?: string; ownerUserId?: string | null },
): Promise<CatalogueEntity> {
  return send(`/api/catalogue/${pluralOf(kind)}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function archiveCatalogueEntity(kind: CatalogueKind, id: string): Promise<CatalogueEntity> {
  return send(`/api/catalogue/${pluralOf(kind)}/${id}/archive`, { method: 'POST', body: '{}' });
}

export async function restoreCatalogueEntity(kind: CatalogueKind, id: string): Promise<CatalogueEntity> {
  return send(`/api/catalogue/${pluralOf(kind)}/${id}/restore`, { method: 'POST', body: '{}' });
}

export async function listProductVersions(productId: string): Promise<{ items: ProductVersion[] }> {
  return send(`/api/catalogue/products/${productId}/versions`);
}

/** NG-790 — per-version activity summary (VERSION field matches). */
export type CatalogueVersionActivitySummary = {
  counts: { total: number; open: number; completed: number };
};

export async function fetchVersionActivitySummary(
  productId: string,
  versionId: string,
): Promise<CatalogueVersionActivitySummary> {
  return send(`/api/catalogue/products/${productId}/versions/${versionId}/activity-summary`);
}

export type ProductVersionInput = {
  name: string;
  description?: string;
  status?: string;
  startDate?: string | null;
  plannedReleaseDate?: string | null;
  actualReleaseDate?: string | null;
};

export async function createProductVersion(
  productId: string,
  body: ProductVersionInput,
): Promise<ProductVersion> {
  return send(`/api/catalogue/products/${productId}/versions`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function updateProductVersion(
  productId: string,
  versionId: string,
  body: Partial<ProductVersionInput>,
): Promise<ProductVersion> {
  return send(`/api/catalogue/products/${productId}/versions/${versionId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function putCatalogueRelationship(
  kind: CatalogueKind,
  id: string,
  relatedKind: CatalogueKind,
  relatedId: string,
): Promise<void> {
  const left = pluralOf(kind);
  const right = pluralOf(relatedKind);
  await send(`/api/catalogue/${left}/${id}/relationships/${right}/${relatedId}`, {
    method: 'PUT',
    body: '{}',
  });
}

export async function deleteCatalogueRelationship(
  kind: CatalogueKind,
  id: string,
  relatedKind: CatalogueKind,
  relatedId: string,
): Promise<void> {
  const left = pluralOf(kind);
  const right = pluralOf(relatedKind);
  await send(`/api/catalogue/${left}/${id}/relationships/${right}/${relatedId}`, {
    method: 'DELETE',
  });
}

export type CatalogueRelations = {
  products?: string[];
  services?: string[];
  components?: string[];
};

/** Diff prev/next relation id sets and apply PUT/DELETE for allowed pairs. */
export async function syncCatalogueRelationships(
  kind: CatalogueKind,
  id: string,
  next: CatalogueRelations,
  prev: CatalogueRelations = {},
): Promise<void> {
  const pairs: Array<{ relatedKind: CatalogueKind; key: keyof CatalogueRelations }> = [];
  if (kind === 'product') {
    pairs.push({ relatedKind: 'service', key: 'services' }, { relatedKind: 'component', key: 'components' });
  } else if (kind === 'service') {
    pairs.push({ relatedKind: 'product', key: 'products' }, { relatedKind: 'component', key: 'components' });
  } else {
    pairs.push({ relatedKind: 'product', key: 'products' }, { relatedKind: 'service', key: 'services' });
  }

  for (const { relatedKind, key } of pairs) {
    const before = new Set((prev[key] || []).map(String));
    const after = new Set((next[key] || []).map(String));
    for (const relatedId of after) {
      if (!before.has(relatedId)) await putCatalogueRelationship(kind, id, relatedKind, relatedId);
    }
    for (const relatedId of before) {
      if (!after.has(relatedId)) await deleteCatalogueRelationship(kind, id, relatedKind, relatedId);
    }
  }
}

export type CatalogueEditor = {
  userId: string;
  fullName: string | null;
  email: string | null;
  isKindWide?: boolean;
};

export type CatalogueManagerSummary = CatalogueEditor & {
  managedCount: number;
  managedEntityIds: string[];
  managedNames: string[];
  isKindWide: boolean;
};

export async function listCatalogueEditors(
  kind: CatalogueKind,
  id: string,
): Promise<{ items: CatalogueEditor[]; canManageEditors: boolean }> {
  return send(`/api/catalogue/${pluralOf(kind)}/${id}/editors`);
}

/** NG-759-P16/P17 — aggregated managers for Products or Services (All filter). */
export async function listCatalogueEditorsSummary(
  kind: 'product' | 'service',
): Promise<{ items: CatalogueManagerSummary[]; canManageEditors: boolean; totalEntityCount?: number }> {
  return send(`/api/catalogue/editors/summary?kind=${kind}`);
}

export async function putCatalogueEditor(kind: CatalogueKind, id: string, userId: string): Promise<void> {
  await send(`/api/catalogue/${pluralOf(kind)}/${id}/editors/${userId}`, { method: 'PUT', body: '{}' });
}

/** NG-759-P17 — grant manager for all current + future entities of the kind. */
export async function putCatalogueKindManager(kind: 'product' | 'service', userId: string): Promise<void> {
  await send(`/api/catalogue/editors/kind/${pluralOf(kind)}/users/${userId}`, {
    method: 'PUT',
    body: '{}',
  });
}

export async function deleteCatalogueEditor(kind: CatalogueKind, id: string, userId: string): Promise<void> {
  await send(`/api/catalogue/${pluralOf(kind)}/${id}/editors/${userId}`, { method: 'DELETE' });
}

export async function deleteCatalogueEditorForKind(
  kind: 'product' | 'service',
  userId: string,
): Promise<void> {
  await send(`/api/catalogue/editors/by-user/${userId}?kind=${kind}`, { method: 'DELETE' });
}

export type StarterSampleStatus = {
  seeded: boolean;
  sampleCount: number;
  seedVersion: number | null;
  seededAt: string | null;
  canGenerate: boolean;
};

export async function getStarterSampleStatus(): Promise<StarterSampleStatus> {
  return send('/api/catalogue/starter-sample');
}

export async function generateStarterSample(): Promise<{
  status: string;
  sampleCount: number;
  seedVersion: number;
}> {
  return send('/api/catalogue/starter-sample', { method: 'POST', body: '{}' });
}
