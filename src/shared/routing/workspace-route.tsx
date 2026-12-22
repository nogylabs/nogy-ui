import { workspaceHref } from './readable-path';
import { createContext, useContext, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';

export type ResolvedWorkspaceRoute = {
  workspaceId: string;
  workspacePath?: string;
  resourceId: string | null;
  kind: 'workspace' | 'activity' | 'board' | 'wiki' | 'whiteboard';
  contentReady?: boolean;
  restricted?: boolean;
};

const WorkspaceRouteContext = createContext<ResolvedWorkspaceRoute | null>(null);

export function WorkspaceRouteProvider({
  value,
  children,
}: {
  value: ResolvedWorkspaceRoute;
  children: ReactNode;
}) {
  return <WorkspaceRouteContext.Provider value={value}>{children}</WorkspaceRouteContext.Provider>;
}

export function useResolvedWorkspaceRoute(): ResolvedWorkspaceRoute | null {
  return useContext(WorkspaceRouteContext);
}

export function useWorkspaceHref(workspaceId?: string): string {
  const route = useResolvedWorkspaceRoute();
  return workspaceHref(workspaceId ?? '', route && route.workspaceId === workspaceId ? route.workspacePath : undefined);
}

/** Resolved UUIDs when the workspace route gate has run; otherwise the raw route params. */
export function useWorkspaceRouteIds() {
  const resolved = useResolvedWorkspaceRoute();
  const params = useParams<{
    workspaceId?: string;
    key?: string;
    boardId?: string;
    pageId?: string;
    whiteboardId?: string;
  }>();
  return {
    workspaceId: resolved?.workspaceId ?? params.workspaceId,
    workspacePath: workspaceHref(resolved?.workspaceId ?? params.workspaceId ?? '', resolved?.workspacePath),
    key: resolved?.kind === 'activity' ? resolved.resourceId ?? undefined : params.key,
    boardId: resolved?.kind === 'board' ? resolved.resourceId ?? undefined : params.boardId,
    pageId: resolved?.kind === 'wiki' ? resolved.resourceId ?? undefined : params.pageId,
    whiteboardId:
      resolved?.kind === 'whiteboard' ? resolved.resourceId ?? undefined : params.whiteboardId,
  };
}

export { activityHref as activityIdHref } from './readable-path';

export function wikiPageIdHref(workspaceId: string, pageId: string): string {
  return `/workspaces/${workspaceId}/wiki/${pageId}`;
}
