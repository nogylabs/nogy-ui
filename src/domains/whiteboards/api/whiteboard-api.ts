import { getToken } from '../../../shared/lib/auth';
import { createFavorite, deleteFavorite } from '../../../shared/lib/favoritesApi';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';

const base = () => getRuntimeApiBase();

function headers(json = true): HeadersInit {
  const token = getToken();
  const h: Record<string, string> = {};
  if (json) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export type WhiteboardUserLite = {
  id: string;
  email: string | null;
  fullName: string | null;
};

export type WhiteboardViewport = {
  x: number;
  y: number;
  zoom: number;
};

export type WhiteboardNode = {
  id: string;
  type: 'sticky' | 'text' | 'rect' | 'circle' | 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  content?: string;
  color?: string;
  borderColor?: string;
  textColor?: string;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  locked?: boolean;
  fileId?: string;
};

export type WhiteboardAnchorSide = 'north' | 'east' | 'south' | 'west';

export type WhiteboardEdge = {
  id: string;
  fromId: string;
  toId: string;
  borderColor?: string;
  fromAnchor?: WhiteboardAnchorSide;
  toAnchor?: WhiteboardAnchorSide;
};

export type WhiteboardDocumentV1 = {
  schemaVersion: 1;
  viewport?: WhiteboardViewport;
  nodes: WhiteboardNode[];
  edges: WhiteboardEdge[];
};

export type WhiteboardListItem = {
  canonicalPath?: string;
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  elementCount: number;
  versionNumber: number;
  createdAt: string;
  updatedAt: string;
  createdBy: WhiteboardUserLite | null;
  updatedBy: WhiteboardUserLite | null;
  archivedAt?: string | null;
};

export type WhiteboardDetail = WhiteboardListItem & {
  documentJson: WhiteboardDocumentV1;
};

export type WhiteboardRestrictedAccess = {
  restricted: true;
  archived: true;
  key: string;
  title: string;
  workspaceId: string;
  archivedAt?: string;
  archivedBy?: string | null;
};

export type WhiteboardGetResult = WhiteboardDetail | WhiteboardRestrictedAccess;

export function isWhiteboardRestrictedAccess(
  value: WhiteboardGetResult,
): value is WhiteboardRestrictedAccess {
  return Boolean((value as WhiteboardRestrictedAccess).restricted && (value as WhiteboardRestrictedAccess).archived);
}

export type WhiteboardListResponse = {
  items: WhiteboardListItem[];
  page: number;
  pageSize: number;
  total: number;
};

export type WhiteboardCapabilities = {
  canViewWhiteboard?: boolean;
  canEditWhiteboard?: boolean;
  canManageWhiteboard?: boolean;
};

export type WhiteboardAttachmentUpload = {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
};

export class WhiteboardVersionConflictError extends Error {
  code = 'VERSION_CONFLICT' as const;
  constructor(message = 'Whiteboard was modified by another user') {
    super(message);
    this.name = 'WhiteboardVersionConflictError';
  }
}

export function getApiBase(): string {
  return base();
}

export function whiteboardAttachmentDownloadUrl(
  workspaceId: string,
  whiteboardId: string,
  fileId: string,
): string {
  return `${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}/attachments/${fileId}/download`;
}

export async function listWhiteboards(
  workspaceId: string,
  opts?: { q?: string; page?: number; pageSize?: number },
): Promise<WhiteboardListResponse> {
  const params = new URLSearchParams();
  if (opts?.q) params.set('q', opts.q);
  if (opts?.page) params.set('page', String(opts.page));
  if (opts?.pageSize) params.set('pageSize', String(opts.pageSize));
  const qs = params.toString();
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards${qs ? `?${qs}` : ''}`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to list whiteboards');
  return res.json();
}

export async function createWhiteboard(
  workspaceId: string,
  body: { title: string; description?: string | null },
): Promise<WhiteboardDetail> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards`, {
    method: 'POST',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to create whiteboard');
  return res.json();
}

export async function getWhiteboard(
  workspaceId: string,
  whiteboardId: string,
): Promise<WhiteboardGetResult> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}`, {
    headers: headers(false),
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (data.restricted && data.archived) return data as WhiteboardRestrictedAccess;
  if (!res.ok) throw new Error(data.message || 'Failed to load whiteboard');
  return data as WhiteboardDetail;
}

/** Active whiteboard detail only — throws when archived/restricted. */
export async function getWhiteboardDetail(
  workspaceId: string,
  whiteboardId: string,
): Promise<WhiteboardDetail> {
  const result = await getWhiteboard(workspaceId, whiteboardId);
  if (isWhiteboardRestrictedAccess(result)) {
    throw new Error('Whiteboard is archived');
  }
  return result;
}

export async function updateWhiteboard(
  workspaceId: string,
  whiteboardId: string,
  body: {
    title: string;
    description?: string | null;
    documentJson: WhiteboardDocumentV1;
    lastKnownVersionNumber: number;
  },
): Promise<WhiteboardDetail> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}`, {
    method: 'PUT',
    headers: headers(),
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (res.status === 409) {
    throw new WhiteboardVersionConflictError(
      (await res.json().catch(() => ({}))).message || 'Whiteboard was modified by another user',
    );
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to save whiteboard');
  return res.json();
}

export async function cloneWhiteboard(
  workspaceId: string,
  whiteboardId: string,
): Promise<WhiteboardDetail> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}/clone`, {
    method: 'POST',
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to clone whiteboard');
  return res.json();
}

export async function archiveWhiteboard(workspaceId: string, whiteboardId: string): Promise<void> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}/archive`, {
    method: 'POST',
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to archive whiteboard');
}

/** @deprecated Use archiveWhiteboard */
export async function deleteWhiteboard(workspaceId: string, whiteboardId: string): Promise<void> {
  return archiveWhiteboard(workspaceId, whiteboardId);
}

export async function uploadWhiteboardAttachment(
  workspaceId: string,
  whiteboardId: string,
  file: File,
): Promise<WhiteboardAttachmentUpload> {
  const token = getToken();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/whiteboards/${whiteboardId}/attachments`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include',
    body: form,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Failed to upload image');
  return res.json();
}

export async function fetchWhiteboardCapabilities(workspaceId: string): Promise<WhiteboardCapabilities> {
  const res = await fetch(`${base()}/api/workspaces/${workspaceId}/capabilities`, {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) return {};
  return res.json();
}

export async function starWhiteboard(whiteboardId: string): Promise<void> {
  await createFavorite({ targetType: 'WHITEBOARD', targetId: whiteboardId });
}

export async function unstarWhiteboard(whiteboardId: string): Promise<void> {
  await deleteFavorite({ targetType: 'WHITEBOARD', targetId: whiteboardId });
}

export async function fetchWhiteboardAttachmentBlob(
  workspaceId: string,
  whiteboardId: string,
  fileId: string,
): Promise<Blob> {
  const res = await fetch(whiteboardAttachmentDownloadUrl(workspaceId, whiteboardId, fileId), {
    headers: headers(false),
    credentials: 'include',
  });
  if (!res.ok) throw new Error('Failed to load image');
  return res.blob();
}

export async function fetchStarredWhiteboardIds(): Promise<Set<string>> {
  const token = getToken();
  const res = await fetch(`${base()}/api/favorites`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return new Set();
  const data = await res.json();
  const items = Array.isArray(data?.items) ? data.items : [];
  return new Set(
    items.filter((i: { targetType?: string }) => i.targetType === 'WHITEBOARD').map((i: { targetId: string }) => i.targetId),
  );
}
