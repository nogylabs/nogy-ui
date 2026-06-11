export type WikiPageHistoryItem = {
  id: string;
  type: string;
  message: string;
  createdAt: string;
};

export type WikiPageHistoryPage = {
  items: WikiPageHistoryItem[];
  nextCursor: string | null;
};

const apiBase = () => (window as any)._env_?.REACT_APP_API_BASE_URL || '';

const authHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

export const listWikiPageHistory = async ({
  pageId,
  limit,
  cursor,
}: {
  pageId: string;
  limit: number;
  cursor?: string | null;
}): Promise<WikiPageHistoryPage> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set('cursor', cursor);
  }

  const response = await fetch(`${apiBase()}/api/wiki/pages/${pageId}/history?${params.toString()}`, {
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch history');
  }

  return response.json();
};
