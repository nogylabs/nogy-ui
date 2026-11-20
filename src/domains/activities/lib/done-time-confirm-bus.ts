import { fetchTimeSummary } from '../api/activity-time-api';

export type DoneTimeConfirmPayload = {
  activityId: string;
  activityKey: string;
  activityName: string;
  /** When set, status change is deferred until Confirm / No time needed. */
  applyStatus?: () => Promise<void>;
  /** Early review keeps session open; DONE gate closes it. */
  keepSessionOpen?: boolean;
  /** Called when modal closes — true if Confirm/No time needed + apply ran (or no gate). */
  onDecision?: (committed: boolean) => void;
};

type Listener = (payload: DoneTimeConfirmPayload, onSettled: () => void) => void;

let listener: Listener | null = null;
const queue: DoneTimeConfirmPayload[] = [];
let draining = false;

export function setDoneTimeConfirmListener(next: Listener | null) {
  listener = next;
  if (next) drainQueue();
}

function drainQueue() {
  if (draining || !listener) return;
  const next = queue.shift();
  if (!next) return;
  draining = true;
  listener(next, () => {
    draining = false;
    drainQueue();
  });
}

export function openDoneTimeConfirm(payload: DoneTimeConfirmPayload) {
  queue.push(payload);
  drainQueue();
}

/**
 * Gate a status move that may land in DONE.
 * - Non-DONE / no pending → runs `apply` immediately.
 * - DONE with pending → opens Log Time Spent; `apply` runs only after Confirm / No time needed.
 * - X / backdrop → does not call `apply`.
 * Returns whether the status change was (or will be) applied in this flow.
 */
export async function withDoneTimeGate(args: {
  activityId: string;
  activityKey?: string | null;
  activityName?: string | null;
  category?: string | null;
  apply: () => Promise<void>;
}): Promise<boolean> {
  const isDone = String(args.category || '').toUpperCase() === 'DONE';
  if (!isDone) {
    await args.apply();
    return true;
  }

  let summary = null as Awaited<ReturnType<typeof fetchTimeSummary>> | null;
  try {
    summary = await fetchTimeSummary(args.activityId);
  } catch {
    summary = null;
  }

  const hasPending =
    Boolean(summary) &&
    (summary!.pendingMinutes > 0 || (summary!.pendingSuggestions?.length ?? 0) > 0);

  if (!hasPending) {
    await args.apply();
    return true;
  }

  return new Promise<boolean>((resolve) => {
    openDoneTimeConfirm({
      activityId: args.activityId,
      activityKey: args.activityKey || args.activityId,
      activityName: args.activityName || '',
      applyStatus: args.apply,
      keepSessionOpen: false,
      onDecision: (committed) => resolve(committed),
    });
  });
}

/** @deprecated Prefer withDoneTimeGate — post-move prompt (no status deferral). */
export function promptDoneTimeConfirmIfNeeded(args: {
  activityId: string;
  activityKey?: string | null;
  activityName?: string | null;
  category?: string | null;
}) {
  if (String(args.category || '').toUpperCase() !== 'DONE') return;
  // Fire-and-forget: only open when pending (avoid empty modal).
  void fetchTimeSummary(args.activityId)
    .then((summary) => {
      if (summary.pendingMinutes <= 0 && (!summary.pendingSuggestions || summary.pendingSuggestions.length === 0)) {
        return;
      }
      openDoneTimeConfirm({
        activityId: args.activityId,
        activityKey: args.activityKey || args.activityId,
        activityName: args.activityName || '',
        keepSessionOpen: false,
      });
    })
    .catch(() => {
      /* ignore — no modal if summary fails */
    });
}
