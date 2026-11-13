import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getCurrentUser } from '../../../shared/lib/auth';
import {
  branchItemToTreeNode,
  fetchWikiBranch,
  fetchWikiPageAncestors,
  type WikiNavBranchItem,
  type WikiTreeNode,
} from '../api/wiki-api';

const ROOT_KEY = 'root';
const DEFAULT_LIMIT = 50;

export function wikiNavQueryKey(
  userId: string | null | undefined,
  workspaceId: string,
  parentKey: string,
  cursor?: string | null
) {
  return ['wiki-nav', userId ?? 'anon', workspaceId, parentKey, cursor ?? ''] as const;
}

export function wikiAncestorsQueryKey(userId: string | null | undefined, pageId: string) {
  return ['wiki-ancestors', userId ?? 'anon', pageId] as const;
}

type BranchEntry = {
  items: WikiNavBranchItem[];
  nextCursor: string | null;
  generation: number;
};

function parentKeyOf(parentId: string | null): string {
  return parentId ?? ROOT_KEY;
}

function findNodeInTree(nodes: WikiTreeNode[], id: string): WikiTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeInTree(node.children, id);
    if (found) return found;
  }
  return null;
}

function mergeNodesPreservingChildren(
  existing: WikiTreeNode | undefined,
  incoming: WikiTreeNode
): WikiTreeNode {
  if (!existing) return incoming;
  return {
    ...incoming,
    children: existing.childrenLoaded ? existing.children : incoming.children,
    childrenLoaded: existing.childrenLoaded || incoming.childrenLoaded,
    childrenState: existing.childrenLoaded ? existing.childrenState : incoming.childrenState,
    nextCursor: existing.childrenLoaded ? existing.nextCursor : incoming.nextCursor,
  };
}

function buildTreeFromBranches(
  branches: Map<string, BranchEntry>,
  loadedChildren: Map<string, { nodes: WikiTreeNode[]; nextCursor: string | null }>
): WikiTreeNode[] {
  const rootEntry = branches.get(ROOT_KEY);
  if (!rootEntry) return [];

  const buildLevel = (parentKey: string): WikiTreeNode[] => {
    const loaded = loadedChildren.get(parentKey);
    if (loaded) {
      return loaded.nodes.map((node) => {
        const childKey = node.id;
        const childLoaded = loadedChildren.has(childKey);
        return {
          ...node,
          childrenLoaded: childLoaded || !node.hasChildren,
          childrenState: childLoaded ? 'loaded' : node.hasChildren ? 'notLoaded' : 'loaded',
          nextCursor: childLoaded ? loadedChildren.get(childKey)?.nextCursor ?? null : null,
          children: childLoaded ? buildLevel(childKey) : [],
        };
      });
    }
    const entry = branches.get(parentKey);
    if (!entry) return [];
    return entry.items.map((item) => {
      const node = branchItemToTreeNode(item);
      const childKey = item.id;
      const childLoaded = loadedChildren.has(childKey);
      return {
        ...node,
        childrenLoaded: childLoaded || !item.hasChildren,
        childrenState: childLoaded ? 'loaded' : item.hasChildren ? 'notLoaded' : 'loaded',
        nextCursor: childLoaded ? loadedChildren.get(childKey)?.nextCursor ?? null : null,
        children: childLoaded ? buildLevel(childKey) : [],
      };
    });
  };

  return buildLevel(ROOT_KEY);
}

/**
 * Identity-scoped lazy wiki navigation (NG-734-P17).
 * Generation counters discard stale/out-of-order branch responses.
 */
export function useWikiNavigation(workspaceId: string | undefined, selectedPageId?: string) {
  const queryClient = useQueryClient();
  const userId = getCurrentUser()?.id ?? getCurrentUser()?.userId ?? null;
  const [tree, setTree] = useState<WikiTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ancestorPathIds, setAncestorPathIds] = useState<string[]>([]);

  const branchesRef = useRef(new Map<string, BranchEntry>());
  const loadedChildrenRef = useRef(new Map<string, { nodes: WikiTreeNode[]; nextCursor: string | null }>());
  const generationRef = useRef(0);
  const workspaceGenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  /** NG-769: dedupe restored-expansion child loads. */
  const childrenInFlightRef = useRef(new Map<string, Promise<void>>());
  const childrenActiveRef = useRef(0);
  const childrenQueueRef = useRef<Array<() => void>>([]);
  const CHILDREN_CONCURRENCY = 4;

  const rebuildTree = useCallback(() => {
    setTree(buildTreeFromBranches(branchesRef.current, loadedChildrenRef.current));
  }, []);

  const bumpGeneration = useCallback(() => {
    generationRef.current += 1;
    return generationRef.current;
  }, []);

  const applyBranch = useCallback(
    (
      parentKey: string,
      items: WikiNavBranchItem[],
      nextCursor: string | null,
      generation: number,
      mode: 'replace' | 'append'
    ) => {
      // Discard stale/out-of-order replaces so older GETs cannot overwrite newer nav state.
      if (mode === 'replace' && generation < generationRef.current) {
        return false;
      }
      if (generation < workspaceGenRef.current) return false;

      const existing = branchesRef.current.get(parentKey);
      if (existing && generation < existing.generation && mode === 'replace') {
        return false;
      }

      const mergedItems =
        mode === 'append' && existing
          ? [...existing.items, ...items.filter((i) => !existing.items.some((e) => e.id === i.id))]
          : items;

      branchesRef.current.set(parentKey, {
        items: mergedItems,
        nextCursor,
        generation: Math.max(generation, existing?.generation ?? 0),
      });

      const nodes = mergedItems.map((item) => {
        const prev = loadedChildrenRef.current.get(parentKey)?.nodes.find((n) => n.id === item.id);
        return mergeNodesPreservingChildren(prev, branchItemToTreeNode(item));
      });
      // Preserve deeper loaded children maps under each node id
      loadedChildrenRef.current.set(parentKey, { nodes, nextCursor });
      rebuildTree();
      return true;
    },
    [rebuildTree]
  );

  const fetchBranch = useCallback(
    async (options: {
      parentId: string;
      cursor?: string | null;
      aroundPageId?: string | null;
      mode?: 'replace' | 'append';
      signal?: AbortSignal;
    }) => {
      if (!workspaceId) return null;
      const parentKey = options.parentId === 'root' ? ROOT_KEY : options.parentId;
      const generation = generationRef.current;
      const res = await fetchWikiBranch(workspaceId, {
        parentId: options.parentId,
        limit: DEFAULT_LIMIT,
        cursor: options.cursor,
        aroundPageId: options.aroundPageId,
        signal: options.signal,
      });
      if (options.signal?.aborted) return null;
      applyBranch(parentKey, res.items, res.nextCursor, generation, options.mode ?? 'replace');
      void queryClient.setQueryData(
        wikiNavQueryKey(userId, workspaceId, parentKey, options.cursor ?? options.aroundPageId ?? ''),
        res
      );
      return res;
    },
    [workspaceId, applyBranch, queryClient, userId]
  );

  const clearNavState = useCallback(() => {
    branchesRef.current = new Map();
    loadedChildrenRef.current = new Map();
    setTree([]);
    setAncestorPathIds([]);
  }, []);

  const invalidateAndReload = useCallback(async () => {
    if (!workspaceId) return;
    bumpGeneration();
    const gen = workspaceGenRef.current;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    clearNavState();
    setLoading(true);
    setError(null);
    try {
      await fetchBranch({ parentId: 'root', signal: ac.signal });
      if (ac.signal.aborted || gen !== workspaceGenRef.current) return;

      if (selectedPageId) {
        const ancestors = await fetchWikiPageAncestors(selectedPageId, ac.signal);
        if (ac.signal.aborted) return;
        void queryClient.setQueryData(wikiAncestorsQueryKey(userId, selectedPageId), ancestors);
        const pathIds = ancestors.map((a) => a.id);
        setAncestorPathIds([...pathIds, selectedPageId]);

        // Locate-window along the path so deep siblings (e.g. child 450/500) appear
        // without loading all preceding siblings.
        if (ancestors.length === 0) {
          await fetchBranch({
            parentId: 'root',
            aroundPageId: selectedPageId,
            signal: ac.signal,
          });
        } else {
          await fetchBranch({
            parentId: 'root',
            aroundPageId: ancestors[0].id,
            signal: ac.signal,
          });
          if (ac.signal.aborted) return;
          for (let i = 0; i < ancestors.length; i++) {
            const nextId = i + 1 < ancestors.length ? ancestors[i + 1].id : selectedPageId;
            await fetchBranch({
              parentId: ancestors[i].id,
              aroundPageId: nextId,
              signal: ac.signal,
            });
            if (ac.signal.aborted) return;
          }
        }
      }
    } catch (e: unknown) {
      if ((e as Error)?.name === 'AbortError') return;
      setError((e as Error)?.message || 'Failed to load wiki navigation');
    } finally {
      if (!ac.signal.aborted) setLoading(false);
    }
  }, [
    workspaceId,
    selectedPageId,
    bumpGeneration,
    clearNavState,
    fetchBranch,
    queryClient,
    userId,
  ]);

  const lastWorkspaceRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!workspaceId) return;

    const workspaceChanged = lastWorkspaceRef.current !== workspaceId;
    lastWorkspaceRef.current = workspaceId;

    const pageAlreadyLoaded =
      !!selectedPageId &&
      !!findNodeInTree(buildTreeFromBranches(branchesRef.current, loadedChildrenRef.current), selectedPageId);

    if (!workspaceChanged && pageAlreadyLoaded) {
      return;
    }

    if (workspaceChanged) {
      workspaceGenRef.current += 1;
      bumpGeneration();
      clearNavState();
    }

    void invalidateAndReload();
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, selectedPageId]);

  const ensureChildrenLoaded = useCallback(
    async (pageId: string) => {
      if (!workspaceId) return;
      if (loadedChildrenRef.current.has(pageId) || branchesRef.current.has(pageId)) {
        return;
      }
      const existing = childrenInFlightRef.current.get(pageId);
      if (existing) {
        await existing;
        return;
      }

      const run = async () => {
        await new Promise<void>((resolve) => {
          const tryStart = () => {
            if (childrenActiveRef.current < CHILDREN_CONCURRENCY) {
              childrenActiveRef.current += 1;
              resolve();
              return;
            }
            childrenQueueRef.current.push(tryStart);
          };
          tryStart();
        });
        try {
          if (loadedChildrenRef.current.has(pageId) || branchesRef.current.has(pageId)) {
            return;
          }
          await fetchBranch({ parentId: pageId });
        } finally {
          childrenActiveRef.current = Math.max(0, childrenActiveRef.current - 1);
          const next = childrenQueueRef.current.shift();
          if (next) next();
        }
      };

      const promise = run().finally(() => {
        childrenInFlightRef.current.delete(pageId);
      });
      childrenInFlightRef.current.set(pageId, promise);
      await promise;
    },
    [workspaceId, fetchBranch]
  );

  const loadMoreChildren = useCallback(
    async (parentId: string | null) => {
      if (!workspaceId) return;
      const parentKey = parentKeyOf(parentId);
      const entry = branchesRef.current.get(parentKey) ?? loadedChildrenRef.current.get(parentKey);
      const nextCursor =
        branchesRef.current.get(parentKey)?.nextCursor ??
        loadedChildrenRef.current.get(parentKey)?.nextCursor ??
        null;
      if (!nextCursor) return;
      void entry;
      await fetchBranch({
        parentId: parentId ?? 'root',
        cursor: nextCursor,
        mode: 'append',
      });
    },
    [workspaceId, fetchBranch]
  );

  /**
   * Refetch only the named parent branches (null → root). Does **not** reload every
   * loaded branch — that caused full-tree flicker on DnD (NGB-074 / NG-735).
   */
  const invalidateAffectedParents = useCallback(
    async (parentIds: Array<string | null>) => {
      bumpGeneration();
      const unique = new Set<string>();
      for (const p of parentIds) {
        unique.add(p == null ? ROOT_KEY : p);
      }
      if (unique.size === 0) return;

      for (const parentId of unique) {
        const key = parentId === 'root' ? ROOT_KEY : parentId;
        branchesRef.current.delete(key);
        loadedChildrenRef.current.delete(key);
      }
      for (const parentId of unique) {
        await fetchBranch({ parentId });
      }
      rebuildTree();
    },
    [bumpGeneration, fetchBranch, rebuildTree]
  );

  /**
   * Optimistic in-tree move: splice the node under the new parent / reorder siblings
   * locally without refetching (NGB-074 / NG-735). Caller should API-persist after;
   * on failure call `invalidateAffectedParents` for old/new parents only.
   */
  const applyOptimisticTreeMove = useCallback(
    (args: {
      pageId: string;
      fromParentId: string | null | undefined;
      toParentId: string | null;
      /** Sibling ids under the destination parent in final order (optional). */
      orderedSiblingIds?: string[];
    }) => {
      const fromKey =
        args.fromParentId === undefined
          ? null
          : args.fromParentId == null
            ? ROOT_KEY
            : args.fromParentId;
      const toKey = args.toParentId == null ? ROOT_KEY : args.toParentId;

      const takeItem = (
        parentKey: string
      ): { item: WikiNavBranchItem; node: WikiTreeNode } | null => {
        const branch = branchesRef.current.get(parentKey);
        const loaded = loadedChildrenRef.current.get(parentKey);
        const itemIdx = branch?.items.findIndex((i) => i.id === args.pageId) ?? -1;
        const nodeIdx = loaded?.nodes.findIndex((n) => n.id === args.pageId) ?? -1;
        if (itemIdx < 0 && nodeIdx < 0) return null;

        const itemFromBranch = itemIdx >= 0 ? branch!.items[itemIdx] : undefined;
        const nodeFromLoaded = nodeIdx >= 0 ? loaded!.nodes[nodeIdx] : undefined;

        if (branch && itemIdx >= 0) {
          branchesRef.current.set(parentKey, {
            ...branch,
            items: branch.items.filter((i) => i.id !== args.pageId),
          });
        }
        if (loaded && nodeIdx >= 0) {
          loadedChildrenRef.current.set(parentKey, {
            ...loaded,
            nodes: loaded.nodes.filter((n) => n.id !== args.pageId),
          });
        }

        let item = itemFromBranch;
        let node = nodeFromLoaded;
        if (!item && node) {
          item = {
            id: node.id,
            parentId: args.toParentId,
            title: node.title,
            slug: node.slug,
            hasChildren: !!(node.hasChildren || (node.children && node.children.length > 0)),
            sortOrder: node.sortOrder,
            versionNumber: node.versionNumber,
            updatedAt: node.updatedAt,
          };
        }
        if (!item) return null;
        if (!node) node = branchItemToTreeNode(item);
        return { item: { ...item, parentId: args.toParentId }, node };
      };

      let taken: { item: WikiNavBranchItem; node: WikiTreeNode } | null = null;
      if (fromKey != null) taken = takeItem(fromKey);
      if (!taken) {
        for (const key of new Set([
          ...branchesRef.current.keys(),
          ...loadedChildrenRef.current.keys(),
        ])) {
          taken = takeItem(key);
          if (taken) break;
        }
      }
      if (!taken) return false;

      if (!branchesRef.current.has(toKey)) {
        branchesRef.current.set(toKey, {
          items: [],
          nextCursor: null,
          generation: generationRef.current,
        });
      }
      if (!loadedChildrenRef.current.has(toKey)) {
        loadedChildrenRef.current.set(toKey, { nodes: [], nextCursor: null });
      }

      const branch = branchesRef.current.get(toKey)!;
      const loaded = loadedChildrenRef.current.get(toKey)!;
      let items = [...branch.items.filter((i) => i.id !== args.pageId), taken.item];
      let nodes = [...loaded.nodes.filter((n) => n.id !== args.pageId), taken.node];

      if (args.orderedSiblingIds && args.orderedSiblingIds.length > 0) {
        const order = args.orderedSiblingIds;
        const rank = (id: string) => {
          const i = order.indexOf(id);
          return i === -1 ? order.length + 1 : i;
        };
        items = [...items].sort((a, b) => rank(a.id) - rank(b.id));
        nodes = [...nodes].sort((a, b) => rank(a.id) - rank(b.id));
        items = items.map((it, idx) => ({ ...it, sortOrder: idx }));
        nodes = nodes.map((n, idx) => ({ ...n, sortOrder: idx }));
      }

      branchesRef.current.set(toKey, { ...branch, items });
      loadedChildrenRef.current.set(toKey, { ...loaded, nodes, nextCursor: loaded.nextCursor });

      // Nesting under a page: mark that page as expandable / children loaded
      if (toKey !== ROOT_KEY) {
        for (const [key, entry] of branchesRef.current) {
          const idx = entry.items.findIndex((i) => i.id === toKey);
          if (idx >= 0) {
            const next = [...entry.items];
            next[idx] = { ...next[idx], hasChildren: true };
            branchesRef.current.set(key, { ...entry, items: next });
          }
        }
        for (const [key, entry] of loadedChildrenRef.current) {
          const idx = entry.nodes.findIndex((n) => n.id === toKey);
          if (idx >= 0) {
            const next = [...entry.nodes];
            next[idx] = {
              ...next[idx],
              hasChildren: true,
              childrenLoaded: true,
              childrenState: 'loaded',
            };
            loadedChildrenRef.current.set(key, { ...entry, nodes: next });
          }
        }
      }

      rebuildTree();
      return true;
    },
    [rebuildTree]
  );

  const clearForAuthChange = useCallback(() => {
    bumpGeneration();
    workspaceGenRef.current += 1;
    abortRef.current?.abort();
    clearNavState();
    void queryClient.removeQueries({ queryKey: ['wiki-nav'] });
    void queryClient.removeQueries({ queryKey: ['wiki-ancestors'] });
  }, [bumpGeneration, clearNavState, queryClient]);

  return {
    tree,
    loading,
    error,
    ancestorPathIds,
    refresh: invalidateAndReload,
    ensureChildrenLoaded,
    loadMoreChildren,
    invalidateAffectedParents,
    applyOptimisticTreeMove,
    clearForAuthChange,
    firstRootId: tree[0]?.id ?? null,
  };
}
