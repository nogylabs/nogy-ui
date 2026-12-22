import { getToken } from './auth';
import { getRuntimeApiBase } from './runtime-api-base';

export type FavoriteTargetType = 'WORKSPACE' | 'SAVED_FILTER' | 'BOARD' | 'WHITEBOARD';

export type FavoriteListItem =
  | {
      id: string;
      targetType: 'WORKSPACE';
      targetId: string;
      createdAt: string;
      cardType: 'WORKSPACE';
      card: {
        canonicalPath?: string;
        id: string;
        name: string;
        slug: string;
        type: string;
        path?: string;
        description?: string | null;
        updatedAt?: string;
        _count?: { activities: number; memberships: number };
      };
    }
  | {
      id: string;
      targetType: 'SAVED_FILTER';
      targetId: string;
      createdAt: string;
      cardType: 'SAVED_FILTER';
      card: {
        canonicalPath?: string;
        id: string;
        ownerUserId: string;
        name: string;
        description?: string | null;
        visibility: string;
        canonicalUrl: string;
        updatedAt?: string;
      };
    }
  | {
      id: string;
      targetType: 'BOARD';
      targetId: string;
      createdAt: string;
      cardType: 'BOARD';
      card: {
        canonicalPath?: string;
        id: string;
        name: string;
        type: string;
        workspaceId: string;
        updatedAt?: string;
        workspace: { name: string; slug: string };
      };
    }
  | {
      id: string;
      targetType: 'WHITEBOARD';
      targetId: string;
      createdAt: string;
      cardType: 'WHITEBOARD';
      card: {
        canonicalPath?: string;
        id: string;
        title: string;
        description?: string | null;
        workspaceId: string;
        updatedAt?: string;
        elementCount?: number;
        workspace: { name: string; slug: string };
      };
    };

export type FavoritesListResponse = {
  items: FavoriteListItem[];
};

type ApiError = Error & { status?: number };

function toError(message: string, status?: number): ApiError {
  const err = new Error(message) as ApiError;
  err.status = status;
  return err;
}

function getApiBase(): string {
  return getRuntimeApiBase();
}

function authHeaders(): HeadersInit {
  const h: Record<string, string> = {};
  const token = getToken();
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function listFavorites(): Promise<FavoritesListResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/favorites`, { headers: authHeaders() });
  if (!res.ok) throw toError(`Failed to list favorites (${res.status})`, res.status);
  return (await res.json()) as FavoritesListResponse;
}

export async function createFavorite(input: { targetType: FavoriteTargetType; targetId: string }): Promise<void> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/favorites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw toError(`Failed to create favorite (${res.status})`, res.status);
}

export async function deleteFavorite(input: { targetType: FavoriteTargetType; targetId: string }): Promise<void> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/favorites/${input.targetType}/${encodeURIComponent(input.targetId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok && res.status !== 204) throw toError(`Failed to delete favorite (${res.status})`, res.status);
}
