/**
 * NG-112 Phase 2 — presentation-only: sort **root** activities (no parent, or parent
 * missing from this workspace payload) by **newest createdAt first**.
 * Imported only from ActivitiesList; do not share with Kanban/board surfaces.
 */

export type ActivityLikeForRootSort = {
  id: string;
  createdAt?: string | null;
  updatedAt?: string;
  parentId?: string | null;
};

export function sortRootActivitiesNewestFirst<T extends ActivityLikeForRootSort>(roots: T[]): T[] {
  return [...roots].sort((a, b) => {
    const ta = new Date(a.createdAt || a.updatedAt || 0).getTime();
    const tb = new Date(b.createdAt || b.updatedAt || 0).getTime();
    return tb - ta;
  });
}
