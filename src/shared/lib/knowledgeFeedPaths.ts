export type KnowledgeFeed = 'wiki' | 'whiteboards';

export function knowledgeFeedFromPath(pathname: string): KnowledgeFeed | null {
  if (pathname === '/home/wiki') return 'wiki';
  if (pathname === '/home/whiteboards') return 'whiteboards';
  return null;
}

export function knowledgeFeedHref(feed: KnowledgeFeed, workspaceId: string | null): string {
  const path = feed === 'wiki' ? '/home/wiki' : '/home/whiteboards';
  if (!workspaceId) return path;
  return `${path}?workspaceIds=${encodeURIComponent(workspaceId)}`;
}
