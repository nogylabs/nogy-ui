export function workspaceLandingPath(workspaceId: string, workspaceType?: string | null) {
  if (workspaceType === 'DOCUMENTATION') return `/workspaces/${workspaceId}/wiki`;
  if (workspaceType === 'PORTFOLIO') return `/workspaces/${workspaceId}/plan`;
  if (workspaceType === 'SERVICE_DESK') return `/workspaces/${workspaceId}`;
  return `/workspaces/${workspaceId}/activities`;
}
