import type { WikiNavBranchItem } from '../api/wiki-api';

export const WIKI_TREE_CACHE_SCHEMA = 1;
export const WIKI_TREE_CACHE_CHANNEL = 'nogira-wiki-tree-cache';
export const WIKI_TREE_CACHE_MAX_BRANCHES = 200;

export type WikiTreeCacheKeyParts = {
  origin: string;
  userId: string;
  workspaceId: string;
  wikiSpaceId: string;
  schemaVersion?: number;
};

export type WikiTreeBranchRecord = {
  parentKey: string;
  items: WikiNavBranchItem[];
  nextCursor: string | null;
  fetchedAt: string;
};

export type WikiTreeSnapshotMeta = {
  updatedAt: string;
  lastSelectedPageId?: string | null;
  schemaVersion: number;
};

export type WikiTreeSnapshot = {
  meta: WikiTreeSnapshotMeta;
  branches: WikiTreeBranchRecord[];
};

export type WikiTreeCacheMessage = {
  type: 'snapshot-updated';
  cacheKey: string;
  updatedAt: string;
};

export function buildWikiTreeCacheKey(parts: WikiTreeCacheKeyParts): string {
  const schema = parts.schemaVersion ?? WIKI_TREE_CACHE_SCHEMA;
  return `${parts.origin}|${parts.userId}|${parts.workspaceId}|${parts.wikiSpaceId}|v${schema}`;
}
