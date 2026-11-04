/** Client mirror of Core Board.configuration.dataSource (NG-739). */

export type BoardDataSourceMode = 'ALL' | 'TYPES' | 'FILTER';

export type BoardDataSourceV1 =
  | { version: 1; mode: 'ALL' }
  | { version: 1; mode: 'TYPES'; activityTypeIds: string[] }
  | { version: 1; mode: 'FILTER'; savedFilterId: string };

export function parseBoardDataSource(raw: unknown): BoardDataSourceV1 {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { version: 1, mode: 'ALL' };
  }
  const root = raw as Record<string, unknown>;
  const ds =
    'mode' in root && typeof root.mode === 'string'
      ? root
      : (root.dataSource as Record<string, unknown> | undefined);
  if (!ds || typeof ds !== 'object' || Array.isArray(ds)) {
    return { version: 1, mode: 'ALL' };
  }
  const mode = ds.mode;
  if (mode === 'TYPES') {
    const ids = Array.isArray(ds.activityTypeIds)
      ? ds.activityTypeIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    if (ids.length === 0) return { version: 1, mode: 'ALL' };
    return { version: 1, mode: 'TYPES', activityTypeIds: [...new Set(ids)] };
  }
  if (mode === 'FILTER') {
    const savedFilterId = typeof ds.savedFilterId === 'string' ? ds.savedFilterId.trim() : '';
    if (!savedFilterId) return { version: 1, mode: 'ALL' };
    return { version: 1, mode: 'FILTER', savedFilterId };
  }
  return { version: 1, mode: 'ALL' };
}

export function boardDataSourceToApiPayload(ds: BoardDataSourceV1): Record<string, unknown> {
  if (ds.mode === 'ALL') return { version: 1, mode: 'ALL' };
  if (ds.mode === 'TYPES') {
    return { version: 1, mode: 'TYPES', activityTypeIds: ds.activityTypeIds };
  }
  return { version: 1, mode: 'FILTER', savedFilterId: ds.savedFilterId };
}
