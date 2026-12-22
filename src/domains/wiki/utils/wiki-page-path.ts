import { readablePath } from '../../../shared/routing/readable-path';
/**
 * Canonical Wiki UI deep link (NG-749-P0 / NGB-099).
 * Never emit `/wiki/pages/:pageId` — that is the REST API shape, not the SPA route.
 */
export function wikiPagePath(workspaceId: string, pageId: string, canonicalPath?: string): string {
  return readablePath(canonicalPath, `/workspaces/${workspaceId}/wiki/${pageId}`);
}

/** Legacy mistaken UI shape; keep only for redirect / rewrite detection. */
export function wikiPageLegacyPagesPath(workspaceId: string, pageId: string): string {
  return `/workspaces/${workspaceId}/wiki/pages/${pageId}`;
}
