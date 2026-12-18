import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WikiTreeNode } from '../api/wiki-api';
import { usePreferences } from '../../../shared/lib/usePreferences';
import type { UiPreferencesV1 } from '../../../shared/lib/uiPreferences';
import {
  collectAllPageIds,
  expansionForOpenPage,
  pathToPageIds,
  pruneExpandedIds,
} from '../utils/wiki-tree';

function sameIds(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const id of a) if (!b.has(id)) return false;
  return true;
}

function readWikiTreePrefs(
  preferences: UiPreferencesV1,
  workspaceId: string
): { expanded: string[]; collapsed: string[] } {
  const ws = preferences.wikiTree?.byWorkspace?.[workspaceId];
  return {
    expanded: ws?.expandedPageIds ?? [],
    collapsed: ws?.collapsedPageIds ?? [],
  };
}

export function useWikiTreeExpansion(
  workspaceId: string,
  tree: WikiTreeNode[],
  selectedPageId?: string,
  options?: {
    /** When true, do not prune expansion prefs merely because a page is not loaded yet. */
    lazy?: boolean;
    /** Explicit ancestor path (root→…→selected) from the ancestors API. */
    ancestorPathIds?: string[];
    onExpandRequest?: (pageId: string) => void;
  }
) {
  const { preferences, setNamespace } = usePreferences();
  const validIds = useMemo(() => collectAllPageIds(tree), [tree]);
  const lazy = Boolean(options?.lazy);
  const ancestorPathIds = options?.ancestorPathIds;
  const onExpandRequest = options?.onExpandRequest;
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  // After the first manual toggle, local state is authoritative; preference
  // snapshot echoes must not rebuild the set (they re-expanded collapsed nodes).
  const userTouchedRef = useRef(false);
  const lastAutoExpandedPageRef = useRef<string | undefined>(undefined);
  // Explicit collapses — persisted so defaults (roots/path) don't undo them on reload.
  const collapsedIdsRef = useRef<Set<string>>(new Set());

  const persist = useCallback(
    async (expanded: Set<string>, collapsed: Set<string>) => {
      const wikiTree = preferences.wikiTree ?? { version: 1 as const, byWorkspace: {} };
      const byWorkspace = {
        ...wikiTree.byWorkspace,
        [workspaceId]: {
          ...(wikiTree.byWorkspace[workspaceId] ?? {}),
          expandedPageIds: [...expanded],
          collapsedPageIds: [...collapsed],
        },
      };
      await setNamespace('wikiTree', { version: 1, byWorkspace }, { source: 'user' });
    },
    [workspaceId, preferences, setNamespace]
  );
  // setNamespace is a new function each render, so persist must not be an effect dependency.
  const persistRef = useRef(persist);
  persistRef.current = persist;

  useEffect(() => {
    userTouchedRef.current = false;
    lastAutoExpandedPageRef.current = undefined;
    collapsedIdsRef.current = new Set();
  }, [workspaceId]);

  // Saved expansion + roots default-open + path to the selected page.
  // The open page's ancestors stay expanded. Other explicit collapses stay closed.
  useEffect(() => {
    if (userTouchedRef.current) return;
    const saved = readWikiTreePrefs(preferences, workspaceId);
    // Lazy nav: absence from a partially loaded tree is not deletion.
    const savedExpanded = lazy ? saved.expanded : pruneExpandedIds(saved.expanded, validIds);
    const savedCollapsed = lazy ? saved.collapsed : pruneExpandedIds(saved.collapsed, validIds);
    const path =
      ancestorPathIds && ancestorPathIds.length > 0
        ? ancestorPathIds
        : selectedPageId
          ? pathToPageIds(tree, selectedPageId)
          : [];
    const revealed = expansionForOpenPage({
      savedExpanded,
      savedCollapsed,
      rootIds: tree.map((root) => root.id),
      pathIds: path,
    });
    if (selectedPageId) lastAutoExpandedPageRef.current = selectedPageId;
    const collapsed = new Set(revealed.collapsedIds);
    collapsedIdsRef.current = collapsed;
    const next = new Set(revealed.expandedIds);
    setExpandedIds((prev) => (sameIds(prev, next) ? prev : next));
    if (revealed.collapsedChanged) {
      void persistRef.current(next, collapsed);
    }
    // NG-773-P3: path / selected first, then other expanded IDs (progressive cold / warm).
    if (onExpandRequest) {
      const pathSet = new Set(path);
      for (const id of path) onExpandRequest(id);
      for (const id of next) {
        if (!pathSet.has(id)) onExpandRequest(id);
      }
    }
  }, [workspaceId, tree, selectedPageId, preferences, validIds, lazy, ancestorPathIds, onExpandRequest]);

  // Reveal the page path when the user navigates, even after manual toggles.
  useEffect(() => {
    if (!selectedPageId || lastAutoExpandedPageRef.current === selectedPageId) return;
    const path =
      ancestorPathIds && ancestorPathIds.length > 0
        ? ancestorPathIds
        : pathToPageIds(tree, selectedPageId);
    if (path.length === 0) return;
    lastAutoExpandedPageRef.current = selectedPageId;
    if (!userTouchedRef.current) return;
    const collapsed = collapsedIdsRef.current;
    let collapsedChanged = false;
    for (const id of path) {
      if (collapsed.delete(id)) collapsedChanged = true;
    }
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of path) next.add(id);
      if (collapsedChanged) void persistRef.current(next, collapsed);
      return sameIds(prev, next) ? prev : next;
    });
    if (onExpandRequest) {
      for (const id of path) onExpandRequest(id);
    }
  }, [selectedPageId, tree, ancestorPathIds, onExpandRequest]);

  const isExpanded = useCallback(
    (pageId: string, _depth: number) => expandedIds.has(pageId),
    [expandedIds]
  );

  const toggleExpanded = useCallback(
    (pageId: string) => {
      userTouchedRef.current = true;
      setExpandedIds((prev) => {
        const next = new Set(prev);
        const collapsed = collapsedIdsRef.current;
        if (next.has(pageId)) {
          next.delete(pageId);
          collapsed.add(pageId);
        } else {
          next.add(pageId);
          collapsed.delete(pageId);
          onExpandRequest?.(pageId);
        }
        void persist(next, collapsed);
        return next;
      });
    },
    [persist, onExpandRequest]
  );

  return { isExpanded, toggleExpanded };
}
