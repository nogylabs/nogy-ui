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
import {
  getWikiTreeSnapshot,
  putWikiTreeSnapshot,
  purgeWikiTreeCacheForUser,
  subscribeWikiTreeCache,
  wikiTreeCacheKey,
} from '../nav/wiki-tree-cache';
import type { WikiTreeBranchRecord } from '../nav/wiki-tree-cache-types';
import { createWikiTreePrefetch } from '../nav/wiki-tree-prefetch';
import { planColdLoad, planParentsToRefresh } from '../nav/wiki-tree-progressive-load';
import { applyRemoteBranch } from '../nav/wiki-tree-reconcile';

const ROOT_KEY = 'root';
const DEFAULT_LIMIT = 50;
const RECONCILE_FOCUS_THROTTLE_MS = 15_000;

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

function collectSurvivingIds(nodes: WikiTreeNode[], into: Set<string>) {
  for (const node of nodes) {
    into.add(node.id);
    if (node.children?.length) collectSurvivingIds(node.children, into);
  }
}

/**
 * Identity-scoped lazy wiki navigation (NG-734-P17) + intelligent warm/cold path (NG-773).
 */
export function useWikiNavigation(workspaceId: string | undefined, selectedPageId?: string) {
  const queryClient = useQueryClient();
  const userId = getCurrentUser()?.id ?? getCurrentUser()?.userId ?? null;
  const [tree, setTree] = useState<WikiTreeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ancestorPathIds, setAncestorPathIds] = useState<string[]>([]);

  const branchesRef = useRef(new Map<string, BranchEntry>());
  const loadedChildrenRef = useRef(
    new Map<string, { nodes: WikiTreeNode[]; nextCursor: string | null }>()
  );
  const generationRef = useRef(0);
  const workspaceGenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const childrenInFlightRef = useRef(new Map<string, Promise<void>>());
  const childrenActiveRef = useRef(0);
  const childrenQueueRef = useRef<Array<() => void>>([]);
  const CHILDREN_CONCURRENCY = 4;
  const hydratedRef = useRef(false);
  const lastFocusReconcileRef = useRef(0);
  const prefetchRef = useRef(createWikiTreePrefetch({ concurrency: 2 }));
  const lastWorkspaceRef = useRef<string | undefined>(undefined);

  const cacheKey = workspaceId && userId
    ? wikiTreeCacheKey({
        origin: typeof window !== 'undefined' ? window.location.origin : 'local',
        userId,
        workspaceId,
        wikiSpaceId: workspaceId,
      })
    : null;

  const rebuildTree = useCallback(() => {
    setTree(buildTreeFromBranches(branchesRef.current, loadedChildrenRef.current));
  }, []);

  const persistSnapshot = useCallback(
    async (selected?: string) => {
      if (!cacheKey) return;
      const branches: WikiTreeBranchRecord[] = [];
      for (const [parentKey, entry] of branchesRef.current) {
        branches.push({
          parentKey,
          items: entry.items,
          nextCursor: entry.nextCursor,
          fetchedAt: new Date().toISOString(),
        });
      }
      await putWikiTreeSnapshot(cacheKey, {
        meta: {
          updatedAt: new Date().toISOString(),
          lastSelectedPageId: selected ?? selectedPageId ?? null,
          schemaVersion: 1,
        },
        branches,
      });
    },
    [cacheKey, selectedPageId]
  );

  const hydrateFromSnapshot = useCallback(
    (snapshotBranches: WikiTreeBranchRecord[]) => {
      branchesRef.current = new Map();
      loadedChildrenRef.current = new Map();
      for (const branch of snapshotBranches) {
        branchesRef.current.set(branch.parentKey, {
          items: branch.items,
          nextCursor: branch.nextCursor,
          generation: generationRef.current,
        });
        loadedChildrenRef.current.set(branch.parentKey, {
          nodes: branch.items.map((item) => branchItemToTreeNode(item)),
          nextCursor: branch.nextCursor,
        });
      }
      rebuildTree();
      hydratedRef.current = branchesRef.current.has(ROOT_KEY);
      return hydratedRef.current;
    },
    [rebuildTree]
  );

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
      if (mode === 'replace' && generation < generationRef.current) return false;
      if (generation < workspaceGenRef.current) return false;

      const existing = branchesRef.current.get(parentKey);
      if (existing && generation < existing.generation && mode === 'replace') return false;

      let mergedItems =
        mode === 'append' && existing
          ? [...existing.items, ...items.filter((i) => !existing.items.some((e) => e.id === i.id))]
          : items;

      if (mode === 'replace' && existing?.items.length) {
        mergedItems = applyRemoteBranch(existing.items, items).items;
      }

      branchesRef.current.set(parentKey, {
        items: mergedItems,
        nextCursor,
        generation: Math.max(generation, existing?.generation ?? 0),
      });

      const nodes = mergedItems.map((item) => {
        const prev = loadedChildrenRef.current.get(parentKey)?.nodes.find((n) => n.id === item.id);
        return mergeNodesPreservingChildren(prev, branchItemToTreeNode(item));
      });
      loadedChildrenRef.current.set(parentKey, { nodes, nextCursor });
      rebuildTree();
      void persistSnapshot();
      return true;
    },
    [rebuildTree, persistSnapshot]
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
    hydratedRef.current = false;
    setTree([]);
    setAncestorPathIds([]);
  }, []);

  const ensureChildrenLoaded = useCallback(
    async (pageId: string, options?: { markLoading?: boolean }) => {
      if (!workspaceId) return;
      if (loadedChildrenRef.current.has(pageId) || branchesRef.current.has(pageId)) return;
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
          if (loadedChildrenRef.current.has(pageId) || branchesRef.current.has(pageId)) return;
          if (options?.markLoading) {
            for (const [parentKey, entry] of loadedChildrenRef.current) {
              const idx = entry.nodes.findIndex((n) => n.id === pageId);
              if (idx < 0) continue;
              const next = [...entry.nodes];
              next[idx] = { ...next[idx], childrenState: 'loading' };
              loadedChildrenRef.current.set(parentKey, { ...entry, nodes: next });
              rebuildTree();
              break;
            }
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
    [workspaceId, fetchBranch, rebuildTree]
  );

  useEffect(() => {
    prefetchRef.current.setRunner(async (parentId) => {
      if (document.hidden) return;
      await ensureChildrenLoaded(parentId);
    });
    return () => prefetchRef.current.dispose();
  }, [ensureChildrenLoaded]);

  const runProgressiveColdLoad = useCallback(
    async (ac: AbortController, expandedIds: string[] = []) => {
      if (!workspaceId) return;
      const ancestors = selectedPageId
        ? await fetchWikiPageAncestors(selectedPageId, ac.signal).catch(() => [])
        : [];
      if (ac.signal.aborted) return;
      void queryClient.setQueryData(wikiAncestorsQueryKey(userId, selectedPageId ?? ''), ancestors);
      const pathIds = ancestors.map((a) => a.id);
      setAncestorPathIds(selectedPageId ? [...pathIds, selectedPageId] : pathIds);

      const plan = planColdLoad({
        selectedPageId,
        ancestorIds: pathIds,
        expandedIds,
      });

      // Root window (locate around first ancestor or selected).
      if (ancestors.length === 0) {
        await fetchBranch({
          parentId: 'root',
          aroundPageId: selectedPageId ?? null,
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

      if (selectedPageId) await ensureChildrenLoaded(selectedPageId, { markLoading: true });

      for (const id of plan.deferredExpandedIds) {
        if (ac.signal.aborted) return;
        await ensureChildrenLoaded(id);
      }
    },
    [workspaceId, selectedPageId, fetchBranch, ensureChildrenLoaded, queryClient, userId]
  );

  const reconcileExpandedParents = useCallback(
    async (ac: AbortController, expandedIds: string[] = []) => {
      if (!workspaceId) return;
      setRefreshing(true);
      try {
        let pathIds = ancestorPathIds.filter((id) => id !== selectedPageId);
        if (selectedPageId) {
          const ancestors = await fetchWikiPageAncestors(selectedPageId, ac.signal).catch(() => []);
          if (ac.signal.aborted) return;
          pathIds = ancestors.map((a) => a.id);
          setAncestorPathIds([...pathIds, selectedPageId]);
        }
        const parents = planParentsToRefresh({
          expandedIds,
          ancestorPathIds: pathIds,
          selectedPageId,
        });
        for (const parentId of parents) {
          if (ac.signal.aborted) return;
          await fetchBranch({
            parentId: parentId === ROOT_KEY ? 'root' : parentId,
            aroundPageId:
              parentId === ROOT_KEY
                ? pathIds[0] ?? selectedPageId ?? null
                : pathIds[pathIds.indexOf(parentId) + 1] ?? selectedPageId ?? null,
            signal: ac.signal,
          });
        }
      } finally {
        if (!ac.signal.aborted) setRefreshing(false);
      }
    },
    [workspaceId, ancestorPathIds, selectedPageId, fetchBranch]
  );

  const bootWorkspace = useCallback(
    async (opts?: { forceCold?: boolean; expandedIds?: string[] }) => {
      if (!workspaceId) return;
      const gen = workspaceGenRef.current;
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      prefetchRef.current.cancelAll();
      setError(null);

      let paintedFromCache = false;
      if (!opts?.forceCold && cacheKey) {
        const snapshot = await getWikiTreeSnapshot(cacheKey);
        if (ac.signal.aborted || gen !== workspaceGenRef.current) return;
        if (snapshot?.branches?.length) {
          paintedFromCache = hydrateFromSnapshot(snapshot.branches);
          if (paintedFromCache) {
            setLoading(false);
            setRefreshing(true);
          }
        }
      }

      if (!paintedFromCache) {
        clearNavState();
        setLoading(true);
      }

      try {
        if (paintedFromCache) {
          await reconcileExpandedParents(ac, opts?.expandedIds ?? []);
        } else {
          await runProgressiveColdLoad(ac, opts?.expandedIds ?? []);
        }
      } catch (e: unknown) {
        if ((e as Error)?.name === 'AbortError') return;
        setError((e as Error)?.message || 'Failed to load wiki navigation');
      } finally {
        if (!ac.signal.aborted && gen === workspaceGenRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      workspaceId,
      cacheKey,
      hydrateFromSnapshot,
      clearNavState,
      reconcileExpandedParents,
      runProgressiveColdLoad,
    ]
  );

  const invalidateAndReload = useCallback(async () => {
    bumpGeneration();
    await bootWorkspace({ forceCold: !hydratedRef.current });
  }, [bumpGeneration, bootWorkspace]);

  useEffect(() => {
    if (!workspaceId) return;

    const workspaceChanged = lastWorkspaceRef.current !== workspaceId;
    lastWorkspaceRef.current = workspaceId;

    // The wiki root and a pending page lookup both have no selected ID.
    // Keep the current tree available for the redirect, even on a cold first visit.
    if (!workspaceChanged) {
      const loadedTree = buildTreeFromBranches(branchesRef.current, loadedChildrenRef.current);
      if (selectedPageId ? findNodeInTree(loadedTree, selectedPageId) : loadedTree.length > 0) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
    }

    if (workspaceChanged) {
      workspaceGenRef.current += 1;
      bumpGeneration();
      hydratedRef.current = false;
      prefetchRef.current.reset();
    }

    void bootWorkspace({ forceCold: workspaceChanged ? false : !hydratedRef.current });
    return () => {
      abortRef.current?.abort();
    };
    // Reboot only for navigation, not for updates to the tree being loaded.
  }, [workspaceId, selectedPageId]);

  useEffect(() => {
    if (!cacheKey) return;
    return subscribeWikiTreeCache(cacheKey, () => {
      // Sibling tab wrote a snapshot — soft reconcile without blanking.
      const now = Date.now();
      if (now - lastFocusReconcileRef.current < RECONCILE_FOCUS_THROTTLE_MS) return;
      lastFocusReconcileRef.current = now;
      const ac = new AbortController();
      void reconcileExpandedParents(ac);
    });
  }, [cacheKey, reconcileExpandedParents]);

  useEffect(() => {
    const onFocus = () => {
      if (document.hidden || !workspaceId || !hydratedRef.current) return;
      const now = Date.now();
      if (now - lastFocusReconcileRef.current < RECONCILE_FOCUS_THROTTLE_MS) return;
      lastFocusReconcileRef.current = now;
      const ac = new AbortController();
      void reconcileExpandedParents(ac);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [workspaceId, reconcileExpandedParents]);

  const loadMoreChildren = useCallback(
    async (parentId: string | null) => {
      if (!workspaceId) return;
      const parentKey = parentKeyOf(parentId);
      const nextCursor =
        branchesRef.current.get(parentKey)?.nextCursor ??
        loadedChildrenRef.current.get(parentKey)?.nextCursor ??
        null;
      if (!nextCursor) return;
      await fetchBranch({
        parentId: parentId ?? 'root',
        cursor: nextCursor,
        mode: 'append',
      });
    },
    [workspaceId, fetchBranch]
  );

  const invalidateAffectedParents = useCallback(
    async (parentIds: Array<string | null>) => {
      bumpGeneration();
      const unique = new Set<string>();
      for (const p of parentIds) unique.add(p == null ? ROOT_KEY : p);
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
      void persistSnapshot();
    },
    [bumpGeneration, fetchBranch, rebuildTree, persistSnapshot]
  );

  const applyOptimisticTreeMove = useCallback(
    (args: {
      pageId: string;
      fromParentId: string | null | undefined;
      toParentId: string | null;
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
            canonicalPath: node.canonicalPath,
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
      void persistSnapshot();
      return true;
    },
    [rebuildTree, persistSnapshot]
  );

  const clearForAuthChange = useCallback(() => {
    bumpGeneration();
    workspaceGenRef.current += 1;
    abortRef.current?.abort();
    prefetchRef.current.cancelAll();
    clearNavState();
    if (userId) void purgeWikiTreeCacheForUser(userId);
    void queryClient.removeQueries({ queryKey: ['wiki-nav'] });
    void queryClient.removeQueries({ queryKey: ['wiki-ancestors'] });
  }, [bumpGeneration, clearNavState, queryClient, userId]);

  const schedulePrefetch = useCallback((parentId: string) => {
    if (document.hidden) return;
    prefetchRef.current.schedulePrefetch(parentId);
  }, []);

  const cancelPrefetch = useCallback(() => {
    prefetchRef.current.cancelAll();
  }, []);

  const survivingIds = new Set<string>();
  collectSurvivingIds(tree, survivingIds);

  return {
    tree,
    loading,
    refreshing,
    error,
    ancestorPathIds,
    refresh: invalidateAndReload,
    ensureChildrenLoaded,
    loadMoreChildren,
    invalidateAffectedParents,
    applyOptimisticTreeMove,
    clearForAuthChange,
    schedulePrefetch,
    cancelPrefetch,
    firstRootId: tree[0]?.id ?? null,
    survivingIds,
  };
}
