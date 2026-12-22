import { workspaceHref } from '../../../shared/routing/readable-path';
export function workspaceLandingPath(workspaceId: string, workspaceType?: string | null, canonicalPath?: string) {
  const base = workspaceHref(workspaceId, canonicalPath);
  if (workspaceType === 'DOCUMENTATION') return `${base}/wiki`;
  if (workspaceType === 'PORTFOLIO') return `${base}/plan`;
  if (workspaceType === 'SERVICE_DESK') return base;
  return `${base}/activities`;
}
