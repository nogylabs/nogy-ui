import type { WikiTreeNode } from '../api/wiki-api';

export type WikiBreadcrumb = { id: string; title: string };

function findPath(nodes: WikiTreeNode[], targetId: string, path: WikiBreadcrumb[]): WikiBreadcrumb[] | null {
  for (const node of nodes) {
    const next = [...path, { id: node.id, title: node.title }];
    if (node.id === targetId) return next;
    const child = findPath(node.children, targetId, next);
    if (child) return child;
  }
  return null;
}

export function buildWikiBreadcrumbs(nodes: WikiTreeNode[], pageId: string): WikiBreadcrumb[] {
  return findPath(nodes, pageId, []) ?? [];
}

export function findFirstTreePageId(nodes: WikiTreeNode[]): string | null {
  if (nodes.length === 0) return null;
  return nodes[0].id;
}

export const WIKI_HOME_TITLE = 'Wiki Home';

export function findWikiTreeNode(nodes: WikiTreeNode[], id: string): WikiTreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findWikiTreeNode(node.children, id);
    if (found) return found;
  }
  return null;
}

export function collectWikiDescendantIds(node: WikiTreeNode): Set<string> {
  const ids = new Set<string>([node.id]);
  for (const child of node.children) {
    for (const id of collectWikiDescendantIds(child)) ids.add(id);
  }
  return ids;
}

export function isWikiHomeNode(node: Pick<WikiTreeNode, 'title'>): boolean {
  return node.title === WIKI_HOME_TITLE;
}

export function findWikiHomePage(nodes: WikiTreeNode[]): WikiTreeNode | null {
  function walk(list: WikiTreeNode[]): WikiTreeNode | null {
    for (const node of list) {
      if (node.title === WIKI_HOME_TITLE) return node;
      const found = walk(node.children);
      if (found) return found;
    }
    return null;
  }
  return walk(nodes);
}

export function findChildNodes(nodes: WikiTreeNode[], parentId: string): WikiTreeNode[] {
  function walk(list: WikiTreeNode[]): WikiTreeNode[] | null {
    for (const node of list) {
      if (node.id === parentId) return node.children;
      const found = walk(node.children);
      if (found) return found;
    }
    return null;
  }
  return walk(nodes) ?? [];
}

export function pathToPageIds(nodes: WikiTreeNode[], pageId: string): string[] {
  const crumbs = buildWikiBreadcrumbs(nodes, pageId);
  return crumbs.map((c) => c.id);
}

export function pruneExpandedIds(expandedIds: string[], validIds: Set<string>): string[] {
  return expandedIds.filter((id) => validIds.has(id));
}

/** Open the current page path. Those ancestors stay open even if they were collapsed. Other collapsed branches stay collapsed. */
export function expansionForOpenPage(args: {
  savedExpanded: string[];
  savedCollapsed: string[];
  rootIds: string[];
  pathIds: string[];
}): { expandedIds: string[]; collapsedIds: string[]; collapsedChanged: boolean } {
  const collapsed = new Set(args.savedCollapsed);
  const expanded = new Set(args.savedExpanded);
  for (const id of args.rootIds) expanded.add(id);
  let collapsedChanged = false;
  for (const id of args.pathIds) {
    expanded.add(id);
    if (collapsed.delete(id)) collapsedChanged = true;
  }
  for (const id of collapsed) expanded.delete(id);
  return {
    expandedIds: [...expanded],
    collapsedIds: [...collapsed],
    collapsedChanged,
  };
}

export function collectAllPageIds(nodes: WikiTreeNode[]): Set<string> {
  const ids = new Set<string>();
  const walk = (list: WikiTreeNode[]) => {
    for (const n of list) {
      ids.add(n.id);
      walk(n.children);
    }
  };
  walk(nodes);
  return ids;
}
