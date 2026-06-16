export type WikiPageComment = {
  id: string;
  body: string;
  author: {
    id: string;
    name: string;
  };
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
};

export type WikiPageCommentPage = {
  items: WikiPageComment[];
  nextCursor: string | null;
  totalCount: number;
};

const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

const authHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

export const listWikiPageComments = async ({
  pageId,
  limit,
  cursor,
}: {
  pageId: string;
  limit: number;
  cursor?: string | null;
}): Promise<WikiPageCommentPage> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set('cursor', cursor);
  }

  const response = await fetch(`${apiBase()}/api/wiki/pages/${pageId}/comments?${params.toString()}`, {
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch comments');
  }

  return response.json();
};

export const createWikiPageComment = async ({
  pageId,
  body,
}: {
  pageId: string;
  body: string;
}): Promise<WikiPageComment> => {
  const response = await fetch(`${apiBase()}/api/wiki/pages/${pageId}/comments`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  });

  if (!response.ok) {
    throw new Error('Failed to create comment');
  }

  return response.json();
};

export const updateWikiPageComment = async ({
  id,
  body,
}: {
  id: string;
  body: string;
}): Promise<WikiPageComment> => {
  const response = await fetch(`${apiBase()}/api/wiki/comments/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  });

  if (!response.ok) {
    throw new Error('Failed to update comment');
  }

  return response.json();
};

export const deleteWikiPageComment = async (id: string): Promise<void> => {
  const response = await fetch(`${apiBase()}/api/wiki/comments/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error('Failed to delete comment');
  }
};
