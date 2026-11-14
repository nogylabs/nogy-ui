import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WikiTreeNode } from '../api/wiki-api';
import { usePreferences } from '../../../shared/lib/usePreferences';
import type { UiPreferencesV1 } from '../../../shared/lib/uiPreferences';
import {
  collectAllPageIds,
  pathToPageIds,
  pruneExpandedIds,
} from '../utils/wiki-tree';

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

  useEffect(() => {
    userTouchedRef.current = false;
    lastAutoExpandedPageRef.current = undefined;
    collapsedIdsRef.current = new Set();
  }, [workspaceId]);

  // Initial hydrate (and re-hydrate while untouched, e.g. async prefs load):
  // saved expansion + roots default-open + path to the selected page,
  // minus pages the user explicitly collapsed.
  useEffect(() => {
    if (userTouchedRef.current) return;
    const saved = readWikiTreePrefs(preferences, workspaceId);
    // Lazy nav: absence from a partially loaded tree is not deletion.
    const next = new Set(lazy ? saved.expanded : pruneExpandedIds(saved.expanded, validIds));
    for (const root of tree) next.add(root.id);
    const path =
      ancestorPathIds && ancestorPathIds.length > 0
        ? ancestorPathIds
        : selectedPageId
          ? pathToPageIds(tree, selectedPageId)
          : [];
    for (const id of path) next.add(id);
    if (selectedPageId) lastAutoExpandedPageRef.current = selectedPageId;
    const collapsed = new Set(lazy ? saved.collapsed : pruneExpandedIds(saved.collapsed, validIds));
    for (const id of collapsed) next.delete(id);
    collapsedIdsRef.current = collapsed;
    setExpandedIds(next);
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
    for (const id of path) collapsedIdsRef.current.delete(id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const id of path) next.add(id);
      return next;
    });
    if (onExpandRequest) {
      for (const id of path) onExpandRequest(id);
    }
  }, [selectedPageId, tree, ancestorPathIds, onExpandRequest]);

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
