import type { WikiTreeNode } from '../api/wiki-api';
import {
  collectWikiDescendantIds,
  findWikiHomePage,
  findWikiTreeNode,
  isWikiHomeNode,
} from '../utils/wiki-tree';

export const wikiTreeDragId = (pageId: string) => `wiki-drag:${pageId}`;
export const wikiTreeDropId = (pageId: string) => `wiki-drop:${pageId}`;
export const wikiInsertBeforeId = (pageId: string) => `wiki-insert:${pageId}`;

export type WikiTreeReorderItem = {
  id: string;
  sortOrder: number;
  parentPageId: string | null;
};

export type WikiTreeMovePlan = {
  reparent?: {
    pageId: string;
    versionNumber: number;
    parentPageId: string | null;
  };
  reorder: WikiTreeReorderItem[];
};

export function parseWikiTreeDragId(id: string): string | null {
  const prefix = 'wiki-drag:';
  return id.startsWith(prefix) ? id.slice(prefix.length) : null;
}

export function parseWikiTreeDropId(id: string): string | null {
  const prefix = 'wiki-drop:';
  return id.startsWith(prefix) ? id.slice(prefix.length) : null;
}

export function parseWikiInsertBeforeId(id: string): string | null {
  const prefix = 'wiki-insert:';
  return id.startsWith(prefix) ? id.slice(prefix.length) : null;
}

export type WikiTreeDnDRejectReason = 'descendant' | 'collapsed' | 'wiki_home_drag';

export function findWikiTreeNodeDepth(
  nodes: WikiTreeNode[],
  pageId: string,
  depth = 0
): number | null {
  for (const node of nodes) {
    if (node.id === pageId) return depth;
    const childDepth = findWikiTreeNodeDepth(node.children, pageId, depth + 1);
    if (childDepth !== null) return childDepth;
  }
  return null;
}

export function findWikiTreeParentId(
  nodes: WikiTreeNode[],
  childId: string,
  parentId: string | null = null
): string | null | undefined {
  for (const node of nodes) {
    if (node.id === childId) return parentId;
    const found = findWikiTreeParentId(node.children, childId, node.id);
    if (found !== undefined) return found;
  }
  return undefined;
}

export function findWikiSiblingContext(
  pageId: string,
  siblings: WikiTreeNode[],
  parentId: string | null = null
): { parentId: string | null; siblings: WikiTreeNode[]; index: number } | null {
  const index = siblings.findIndex((n) => n.id === pageId);
  if (index >= 0) return { parentId, siblings, index };
  for (const node of siblings) {
    const found = findWikiSiblingContext(pageId, node.children, node.id);
    if (found) return found;
  }
  return null;
}

export function resolveVisibleParentId(tree: WikiTreeNode[], parentId: string | null): string | null {
  if (parentId) return parentId;
  return findWikiHomePage(tree)?.id ?? null;
}

export function validateWikiTreeNestDrop(params: {
  draggedId: string;
  targetParentId: string;
  tree: WikiTreeNode[];
  isExpanded: (pageId: string, depth: number) => boolean;
}): { ok: true } | { ok: false; reason: WikiTreeDnDRejectReason } {
  const { draggedId, targetParentId, tree, isExpanded } = params;

  if (draggedId === targetParentId) {
    return { ok: true };
  }

  const draggedNode = findWikiTreeNode(tree, draggedId);
  if (!draggedNode) {
    return { ok: true };
  }

  if (isWikiHomeNode(draggedNode)) {
    return { ok: false, reason: 'wiki_home_drag' };
  }

  const descendants = collectWikiDescendantIds(draggedNode);
  if (descendants.has(targetParentId)) {
    return { ok: false, reason: 'descendant' };
  }

  const targetNode = findWikiTreeNode(tree, targetParentId);
  if (targetNode && targetNode.children.length > 0) {
    const depth = findWikiTreeNodeDepth(tree, targetParentId);
    if (depth !== null && !isExpanded(targetParentId, depth)) {
      return { ok: false, reason: 'collapsed' };
    }
  }

  return { ok: true };
}

export function validateWikiTreeInsertBefore(params: {
  draggedId: string;
  insertBeforeId: string;
  tree: WikiTreeNode[];
}): { ok: true } | { ok: false; reason: WikiTreeDnDRejectReason } {
  const { draggedId, insertBeforeId, tree } = params;

  if (draggedId === insertBeforeId) {
    return { ok: true };
  }

  const draggedNode = findWikiTreeNode(tree, draggedId);
  if (!draggedNode) {
    return { ok: true };
  }

  if (isWikiHomeNode(draggedNode)) {
    return { ok: false, reason: 'wiki_home_drag' };
  }

  const descendants = collectWikiDescendantIds(draggedNode);
  if (descendants.has(insertBeforeId)) {
    return { ok: false, reason: 'descendant' };
  }

  return { ok: true };
}

export function buildInsertBeforeMovePlan(
  tree: WikiTreeNode[],
  draggedId: string,
  insertBeforeId: string
): WikiTreeMovePlan | null {
  if (draggedId === insertBeforeId) return null;

  const draggedNode = findWikiTreeNode(tree, draggedId);
  if (!draggedNode) return null;

  const anchorCtx = findWikiSiblingContext(insertBeforeId, tree);
  if (!anchorCtx) return null;

  const resolvedParentId = resolveVisibleParentId(tree, anchorCtx.parentId);
  const withoutDragged = anchorCtx.siblings.filter((n) => n.id !== draggedId);
  const insertIndex = withoutDragged.findIndex((n) => n.id === insertBeforeId);
  if (insertIndex < 0) return null;

  const nextSiblings = [...withoutDragged];
  nextSiblings.splice(insertIndex, 0, draggedNode);

  const currentParentId = resolveVisibleParentId(
    tree,
    findWikiTreeParentId(tree, draggedId) ?? null
  );
  const parentChanged = currentParentId !== resolvedParentId;

  const currentIndex = anchorCtx.siblings.findIndex((n) => n.id === draggedId);
  if (!parentChanged && currentIndex >= 0 && currentIndex === insertIndex) {
    return null;
  }

  const reorder: WikiTreeReorderItem[] = nextSiblings.map((node, sortOrder) => ({
    id: node.id,
    sortOrder,
    parentPageId: resolvedParentId,
  }));

  const plan: WikiTreeMovePlan = { reorder };
  if (parentChanged) {
    plan.reparent = {
      pageId: draggedId,
      versionNumber: draggedNode.versionNumber,
      parentPageId: resolvedParentId,
    };
  }

  return plan;
}

export function buildNestUnderMovePlan(
  tree: WikiTreeNode[],
  draggedId: string,
  targetParentId: string
): WikiTreeMovePlan | null {
  if (draggedId === targetParentId) return null;

  const draggedNode = findWikiTreeNode(tree, draggedId);
  const targetNode = findWikiTreeNode(tree, targetParentId);
  if (!draggedNode || !targetNode) return null;

  const currentParentId = resolveVisibleParentId(
    tree,
    findWikiTreeParentId(tree, draggedId) ?? null
  );
  const parentChanged = currentParentId !== targetParentId;

  const childIds = targetNode.children.map((c) => c.id).filter((id) => id !== draggedId);
  const nextChildIds = [...childIds, draggedId];

  const currentChildIndex = targetNode.children.findIndex((c) => c.id === draggedId);
  if (!parentChanged && currentChildIndex === nextChildIds.length - 1) {
    return null;
  }

  const reorder: WikiTreeReorderItem[] = nextChildIds.map((id, sortOrder) => ({
    id,
    sortOrder,
    parentPageId: targetParentId,
  }));

  const plan: WikiTreeMovePlan = { reorder };
  if (parentChanged) {
    plan.reparent = {
      pageId: draggedId,
      versionNumber: draggedNode.versionNumber,
      parentPageId: targetParentId,
    };
  }

  return plan;
}

export function wikiTreeDnDRejectMessage(reason: WikiTreeDnDRejectReason): string {
  switch (reason) {
    case 'collapsed':
      return 'Expand the branch before moving a page into it.';
    case 'descendant':
      return 'Cannot move a page into its own descendant.';
    case 'wiki_home_drag':
      return 'Wiki Home cannot be moved.';
    default: {
      const _exhaustive: never = reason;
      return _exhaustive;
    }
  }
}
