export type ActivityComment = {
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

export type ActivityCommentPage = {
  items: ActivityComment[];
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

export const listActivityComments = async ({
  activityId,
  limit,
  cursor,
}: {
  activityId: string;
  limit: number;
  cursor?: string | null;
}): Promise<ActivityCommentPage> => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) {
    params.set('cursor', cursor);
  }

  const response = await fetch(`${apiBase()}/api/activities/${activityId}/comments?${params.toString()}`, {
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch comments');
  }

  return response.json();
};

export const createActivityComment = async ({
  activityId,
  body,
}: {
  activityId: string;
  body: string;
}): Promise<ActivityComment> => {
  const response = await fetch(`${apiBase()}/api/activities/${activityId}/comments`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  });

  if (!response.ok) {
    throw new Error('Failed to create comment');
  }

  return response.json();
};

export const updateActivityComment = async ({
  id,
  body,
}: {
  id: string;
  body: string;
}): Promise<ActivityComment> => {
  const response = await fetch(`${apiBase()}/api/comments/${id}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  });

  if (!response.ok) {
    throw new Error('Failed to update comment');
  }

  return response.json();
};

export const deleteActivityComment = async (id: string): Promise<void> => {
  const response = await fetch(`${apiBase()}/api/comments/${id}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });

  if (!response.ok) {
    throw new Error('Failed to delete comment');
  }
};
