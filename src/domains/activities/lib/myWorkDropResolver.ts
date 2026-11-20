import { getToken } from '../../../shared/lib/auth';
import { showToast } from '../../../shared/components/toast';
import type { MyWorkColumnKey } from './myWorkColumns';
import type { MyWorkColumnCard } from './myWorkColumns';
import {
  resolveEffectiveStatusKeys,
  type QuadrantPrefs,
  type StatusCatalogEntry,
} from './myWorkQuadrants';

export type ActivityValidStatus = {
  id: string;
  key: string;
  name: string;
  category: string;
  color?: string;
};

export type MyWorkDropUiAction =
  | { kind: 'noop' }
  | { kind: 'auto'; statusId: string; statusKey: string }
  | { kind: 'status-picker'; candidates: ActivityValidStatus[]; targetColumn: MyWorkColumnKey }
  | { kind: 'waiting-modal'; optionalStatus: boolean }
  | { kind: 'needs-attention-modal' }
  /** Leave Needs Attention → Ready / Active / Waiting: clear/change due+priority + pick status (NG-757-P11). */
  | { kind: 'leave-needs-attention-modal'; targetColumn: MyWorkColumnKey }
  | { kind: 'denied'; message: string };

function apiBase() {
  return (window as any)._env_?.REACT_APP_API_BASE_URL as string;
}

function authHeaders(extra?: Record<string, string>) {
  const token = getToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'Content-Type': 'application/json',
    ...extra,
  };
}

export async function fetchValidTransitions(activityId: string): Promise<ActivityValidStatus[]> {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}/valid-transitions`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { validStatuses?: ActivityValidStatus[] };
  return Array.isArray(data.validStatuses) ? data.validStatuses : [];
}

export async function moveActivityToStatus(
  activityId: string,
  statusId: string,
  meta?: {
    activityKey?: string | null;
    activityName?: string | null;
    category?: string | null;
  },
): Promise<boolean> {
  const { withDoneTimeGate } = await import('./done-time-confirm-bus');
  let moved = false;
  try {
    const ok = await withDoneTimeGate({
      activityId,
      activityKey: meta?.activityKey,
      activityName: meta?.activityName,
      category: meta?.category,
      apply: async () => {
        const res = await fetch(`${apiBase()}/api/activities/${activityId}/move-to-status`, {
          method: 'PATCH',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({ statusId }),
        });
        if (!res.ok) {
          let message = 'Status change failed';
          try {
            const body = (await res.json()) as { error?: string; message?: string };
            if (body?.error) message = body.error;
            else if (body?.message) message = body.message;
          } catch {
            /* ignore */
          }
          showToast({ variant: 'red', message });
          throw new Error(message);
        }
        moved = true;
      },
    });
    return ok && moved;
  } catch {
    return false;
  }
}

export async function patchActivity(activityId: string, body: Record<string, unknown>): Promise<boolean> {
  const res = await fetch(`${apiBase()}/api/activities/${activityId}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    showToast({ variant: 'red', message: 'Update failed' });
    return false;
  }
  return true;
}

function targetStatusKeys(
  columnKey: MyWorkColumnKey,
  quadrants: Record<string, QuadrantPrefs>,
  catalog: StatusCatalogEntry[],
): string[] {
  if (columnKey === 'recentlyCompleted') {
    return catalog.filter((s) => s.category === 'DONE').map((s) => s.key);
  }
  if (columnKey === 'waiting') {
    const blocked = new Set(catalog.filter((s) => s.category === 'BLOCKED').map((s) => s.key));
    return resolveEffectiveStatusKeys(quadrants.waiting, catalog).filter((k) => !blocked.has(k));
  }
  if (columnKey === 'needsAttention') {
    const mapped = resolveEffectiveStatusKeys(quadrants.needsAttention, catalog);
    const blocked = catalog.filter((s) => s.category === 'BLOCKED').map((s) => s.key);
    return [...new Set([...mapped, ...blocked])];
  }
  if (columnKey === 'activeWork') return resolveEffectiveStatusKeys(quadrants.activeWork, catalog);
  if (columnKey === 'readyToStart') return resolveEffectiveStatusKeys(quadrants.readyToStart, catalog);
  return [];
}

export function transitionsForColumn(
  valid: ActivityValidStatus[],
  columnKey: MyWorkColumnKey,
  quadrants: Record<string, QuadrantPrefs>,
  catalog: StatusCatalogEntry[],
): ActivityValidStatus[] {
  const keys = new Set(targetStatusKeys(columnKey, quadrants, catalog).map((k) => k.toUpperCase()));
  if (columnKey === 'recentlyCompleted') {
    return valid.filter((s) => s.category === 'DONE');
  }
  if (keys.size === 0) return valid;
  return valid.filter((s) => keys.has(s.key.toUpperCase()));
}

/** Drag-session preview: which columns accept this card and which statuses to show (NG-757-P8 / P10).
 * Pass `valid: null` while transitions are still loading — status columns stay droppable (optimistic). */
export function previewMyWorkColumnDrop(args: {
  fromColumn: MyWorkColumnKey;
  toColumn: MyWorkColumnKey;
  valid: ActivityValidStatus[] | null;
  quadrants: Record<string, QuadrantPrefs>;
  catalog: StatusCatalogEntry[];
}): { canDrop: boolean; statuses: ActivityValidStatus[]; mode: 'noop' | 'modal' | 'status' } {
  const { fromColumn, toColumn, valid, quadrants, catalog } = args;
  if (fromColumn === toColumn) {
    return { canDrop: false, statuses: [], mode: 'noop' };
  }
  if (toColumn === 'waiting') {
    return {
      canDrop: true,
      statuses: valid ? transitionsForColumn(valid, 'waiting', quadrants, catalog) : [],
      mode: 'modal',
    };
  }
  if (toColumn === 'needsAttention') {
    return {
      canDrop: true,
      statuses: valid ? transitionsForColumn(valid, 'needsAttention', quadrants, catalog) : [],
      mode: 'modal',
    };
  }
  // Leaving Needs Attention always opens the leave modal (priority/due) even if status already fits Active/Ready.
  if (
    fromColumn === 'needsAttention' &&
    (toColumn === 'readyToStart' || toColumn === 'activeWork')
  ) {
    return {
      canDrop: true,
      statuses: valid ? transitionsForColumn(valid, toColumn, quadrants, catalog) : [],
      mode: 'modal',
    };
  }
  // NG-757-P10: do not disable droppables before valid-transitions return (empty [] looked like "no drop").
  if (valid === null) {
    return { canDrop: true, statuses: [], mode: 'status' };
  }
  const statuses = transitionsForColumn(valid, toColumn, quadrants, catalog);
  return {
    canDrop: statuses.length > 0,
    statuses,
    mode: 'status',
  };
}

export function resolveMyWorkDropAction(args: {
  fromColumn: MyWorkColumnKey;
  toColumn: MyWorkColumnKey;
  card: MyWorkColumnCard;
  quadrants: Record<string, QuadrantPrefs>;
  catalog: StatusCatalogEntry[];
}): MyWorkDropUiAction {
  const { fromColumn, toColumn, card } = args;
  if (fromColumn === toColumn) return { kind: 'noop' };

  // Leaving Needs Attention: always offer due/priority cleanup before destination status (NG-757-P11).
  if (
    fromColumn === 'needsAttention' &&
    (toColumn === 'readyToStart' || toColumn === 'activeWork' || toColumn === 'waiting')
  ) {
    return { kind: 'leave-needs-attention-modal', targetColumn: toColumn };
  }

  if (toColumn === 'waiting') {
    const optionalStatus = card.waitingReason === 'delegated' || fromColumn === 'waiting';
    return { kind: 'waiting-modal', optionalStatus };
  }

  if (toColumn === 'needsAttention') {
    return { kind: 'needs-attention-modal' };
  }

  if (fromColumn === 'recentlyCompleted' || toColumn === 'recentlyCompleted') {
    return { kind: 'status-picker', candidates: [], targetColumn: toColumn };
  }

  const pair =
    (fromColumn === 'readyToStart' && toColumn === 'activeWork') ||
    (fromColumn === 'activeWork' && toColumn === 'readyToStart');
  if (pair) {
    return { kind: 'status-picker', candidates: [], targetColumn: toColumn };
  }

  return { kind: 'status-picker', candidates: [], targetColumn: toColumn };
}

export async function applyAutoOrPickerDrop(args: {
  action: Extract<MyWorkDropUiAction, { kind: 'status-picker' }>;
  card: MyWorkColumnCard;
  quadrants: Record<string, QuadrantPrefs>;
  catalog: StatusCatalogEntry[];
}): Promise<MyWorkDropUiAction> {
  const valid = await fetchValidTransitions(args.card.id);
  const candidates = transitionsForColumn(valid, args.action.targetColumn, args.quadrants, args.catalog);
  if (candidates.length === 0) {
    return { kind: 'denied', message: 'No valid transition for this column' };
  }
  if (candidates.length === 1) {
    return { kind: 'auto', statusId: candidates[0].id, statusKey: candidates[0].key };
  }
  return { kind: 'status-picker', candidates, targetColumn: args.action.targetColumn };
}

export async function executeAutoTransition(card: MyWorkColumnCard, statusId: string): Promise<boolean> {
  return moveActivityToStatus(card.id, statusId, {
    activityKey: card.activityKey,
    activityName: card.title,
  });
}
