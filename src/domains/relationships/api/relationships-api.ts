import { getToken } from '../../../shared/lib/auth';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const base = () => getRuntimeApiBase();

function headers(json = true): HeadersInit {
  const token = getToken();
  const next: Record<string, string> = {};
  if (json) next['Content-Type'] = 'application/json';
  if (token) next.Authorization = `Bearer ${token}`;
  return next;
}

export type RelationshipEndpointType = 'ACTIVITY' | 'WIKI_PAGE' | 'WHITEBOARD';
export type RelationshipType =
  | 'BLOCKS'
  | 'RELATES_TO'
  | 'DUPLICATES'
  | 'SPECIFICATION'
  | 'DESIGN'
  | 'REFERENCE';

export type RelationshipTarget = {
  canonicalPath?: string;
  id: string;
  type: RelationshipEndpointType;
  key?: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  relationType: RelationshipType;
  relationshipId: string;
  linkedAt: string;
  isUpdatedSinceLink?: boolean;
  targetUpdatedAt?: string;
  isAutomatic?: boolean;
  activityTypeIcon?: string;
  activityTypeColor?: string;
  activityTypeName?: string;
  requiredStatus?: string[];
  blockerCurrentStatusKey?: string;
};

export type ActivityRelationships = {
  dependencies: {
    blocks: RelationshipTarget[];
    blockedBy: RelationshipTarget[];
    relatesTo: RelationshipTarget[];
    duplicates: RelationshipTarget[];
  };
  knowledge: {
    specifications: RelationshipTarget[];
    designs: RelationshipTarget[];
    references: RelationshipTarget[];
  };
  whiteboards: {
    referencedOn: RelationshipTarget[];
  };
  impact: {
    directCount: number;
    indirectCount: number;
  };
};

export type RelationshipImpactActivity = {
  canonicalPath?: string;
  id: string;
  key: string;
  title: string;
  workspaceName: string;
};

export type RelationshipImpact = {
  direct: RelationshipImpactActivity[];
  indirect: RelationshipImpactActivity[];
};

export type RelationshipBacklinkItem = {
  canonicalPath?: string;
  id: string;
  type: RelationshipEndpointType;
  key?: string;
  title: string;
  workspaceId: string;
  workspaceName: string;
  relationType: RelationshipType;
  inverseLabel: string;
  relationshipId: string;
  linkedAt: string;
  activityTypeIcon?: string;
  activityTypeColor?: string;
  activityTypeName?: string;
};

export type CreateRelationshipInput = {
  sourceId: string;
  targetId: string;
  targetType: RelationshipEndpointType;
  relationshipType: RelationshipType;
  metadata?: Record<string, unknown>;
};

export type CreateRelationshipResult = {
  relationship: {
    id: string;
    sourceType: RelationshipEndpointType;
    sourceId: string;
    targetType: RelationshipEndpointType;
    targetId: string;
    relationshipType: RelationshipType;
    linkedAt: string;
  };
  parentChildWarning: boolean;
};

export type PlanBlockEdge = {
  relationshipId?: string;
  sourceActivityId: string;
  targetActivityId: string;
};

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export async function fetchActivityRelationships(activityId: string): Promise<ActivityRelationships> {
  const res = await fetch(`${base()}/api/relationships/activities/${activityId}/relationships`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load relationships');
  }
  const data = await res.json();
  return {
    dependencies: {
      blocks: asArray<RelationshipTarget>(data?.dependencies?.blocks),
      blockedBy: asArray<RelationshipTarget>(data?.dependencies?.blockedBy),
      relatesTo: asArray<RelationshipTarget>(data?.dependencies?.relatesTo),
      duplicates: asArray<RelationshipTarget>(data?.dependencies?.duplicates),
    },
    knowledge: {
      specifications: asArray<RelationshipTarget>(data?.knowledge?.specifications),
      designs: asArray<RelationshipTarget>(data?.knowledge?.designs),
      references: asArray<RelationshipTarget>(data?.knowledge?.references),
    },
    whiteboards: {
      referencedOn: asArray<RelationshipTarget>(data?.whiteboards?.referencedOn),
    },
    impact: {
      directCount: Number(data?.impact?.directCount || 0),
      indirectCount: Number(data?.impact?.indirectCount || 0),
    },
  };
}

export async function fetchActivityRelationshipImpact(activityId: string): Promise<RelationshipImpact> {
  const res = await fetch(`${base()}/api/relationships/activities/${activityId}/relationships/impact`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load impact');
  }
  const data = await res.json();
  return {
    direct: asArray<RelationshipImpactActivity>(data?.direct),
    indirect: asArray<RelationshipImpactActivity>(data?.indirect),
  };
}

export async function createRelationship(input: CreateRelationshipInput): Promise<CreateRelationshipResult> {
  const res = await fetch(`${base()}/api/relationships`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify({
      sourceType: 'ACTIVITY',
      sourceId: input.sourceId,
      targetType: input.targetType,
      targetId: input.targetId,
      relationshipType: input.relationshipType,
      ...(input.metadata ? { metadata: input.metadata } : {}),
    }),
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to create relationship');
  }
  return res.json();
}

export async function deleteRelationship(relationshipId: string): Promise<void> {
  const res = await fetch(`${base()}/api/relationships/${relationshipId}`, {
    method: 'DELETE',
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to delete relationship');
  }
}

export async function fetchWikiBacklinks(pageId: string): Promise<RelationshipBacklinkItem[]> {
  const res = await fetch(`${base()}/api/relationships/wiki/pages/${pageId}/relationships/backlinks`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load wiki backlinks');
  }
  const data = await res.json();
  return asArray<RelationshipBacklinkItem>(data?.usedByActivities);
}

export async function fetchWhiteboardBacklinks(whiteboardId: string): Promise<RelationshipBacklinkItem[]> {
  const res = await fetch(`${base()}/api/relationships/whiteboards/${whiteboardId}/relationships/backlinks`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load whiteboard backlinks');
  }
  const data = await res.json();
  return asArray<RelationshipBacklinkItem>(data?.referencedByActivities);
}

export async function fetchWorkspaceBlockEdges(workspaceId: string): Promise<PlanBlockEdge[]> {
  const res = await fetch(`${base()}/api/relationships/workspaces/${workspaceId}/block-edges`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error((await res.json().catch(() => ({}))).error || 'Failed to load block edges');
  }
  const data = await res.json();
  return asArray<PlanBlockEdge>(data?.blockEdges);
}
