import type { WikiNavBranchItem } from '../api/wiki-api';

export type ReconcileBranchResult = {
  items: WikiNavBranchItem[];
  removedIds: string[];
  changed: boolean;
};

/** Merge remote branch items into local order-preserving lists. */
export function applyRemoteBranch(
  localItems: WikiNavBranchItem[] | undefined,
  remoteItems: WikiNavBranchItem[]
): ReconcileBranchResult {
  const local = localItems ?? [];
  const remoteById = new Map(remoteItems.map((item) => [item.id, item]));
  const removedIds: string[] = [];
  for (const item of local) {
    if (!remoteById.has(item.id)) removedIds.push(item.id);
  }

  // Prefer remote order (server truth) while carrying any identical fields.
  const items = remoteItems.map((remote) => {
    const prev = local.find((l) => l.id === remote.id);
    if (!prev) return remote;
    return { ...prev, ...remote };
  });

  const changed =
    removedIds.length > 0 ||
    items.length !== local.length ||
    items.some((item, index) => {
      const prev = local[index];
      return (
        !prev ||
        prev.id !== item.id ||
        prev.title !== item.title ||
        prev.sortOrder !== item.sortOrder ||
        prev.hasChildren !== item.hasChildren ||
        prev.updatedAt !== item.updatedAt
      );
    });

  return { items, removedIds, changed };
}

/** Nearest surviving ancestor for a deleted selection (root → … → leaf). */
export function remapSelectionAfterDelete(
  selectedPageId: string | undefined,
  ancestorPathIds: string[],
  survivingIds: Set<string>
): string | null {
  if (!selectedPageId) return null;
  if (survivingIds.has(selectedPageId)) return selectedPageId;
  for (let i = ancestorPathIds.length - 1; i >= 0; i -= 1) {
    const id = ancestorPathIds[i];
    if (id !== selectedPageId && survivingIds.has(id)) return id;
  }
  return null;
}
