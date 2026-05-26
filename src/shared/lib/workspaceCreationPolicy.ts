export type WorkspaceCreationPolicy = {
  canCreate: boolean;
  allowedTypes: string[];
};

export async function fetchWorkspaceCreationPolicy(): Promise<WorkspaceCreationPolicy> {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const token = localStorage.getItem('token');
  const headers: HeadersInit = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  try {
    const response = await fetch(`${base}/api/workspaces/creation-policy`, {
      credentials: 'include',
      headers,
    });
    if (!response.ok) {
      return { canCreate: false, allowedTypes: [] };
    }
    const data = await response.json();
    return {
      canCreate: Boolean(data?.canCreate),
      allowedTypes: Array.isArray(data?.allowedTypes) ? data.allowedTypes : [],
    };
  } catch {
    return { canCreate: false, allowedTypes: [] };
  }
}
