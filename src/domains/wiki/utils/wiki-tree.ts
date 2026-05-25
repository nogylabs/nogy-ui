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
