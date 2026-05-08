export async function exportCSV(workspaceId: string, all: boolean = false): Promise<void> {
  try {
    const token = localStorage.getItem('token');
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    
    const response = await fetch(`${base}/api/workspaces/${workspaceId}/activities/export?format=csv&all=${all}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.ok) {
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `activities-${workspaceId}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }
  } catch (error) {
    console.error('Failed to export CSV:', error);
  }
}

type Activity = {
  id: string;
  [key: string]: any;
};

export async function reorderActivities(
  workspaceId: string,
  activities: Activity[],
  draggedId: string,
  targetId: string,
  mode: 'before' | 'after' | 'inside' = 'before',
): Promise<Activity[]> {
  const token = localStorage.getItem('token');
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

  await fetch(`${base}/api/activities/reorder-tree`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      workspaceId,
      draggedId,
      targetId,
      mode,
    }),
  });

  return activities;
}
