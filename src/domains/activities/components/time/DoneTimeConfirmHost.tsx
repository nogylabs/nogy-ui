import { useEffect, useRef, useState } from 'react';
import {
  setDoneTimeConfirmListener,
  type DoneTimeConfirmPayload,
} from '../../lib/done-time-confirm-bus';
import { fetchTimeSummary, type TimeSummary } from '../../api/activity-time-api';
import { setDailyHoursMinutes } from './format-minutes';
import DoneTimeConfirmModal from './DoneTimeConfirmModal';

/**
 * Global host for Log Time Spent — DONE gate (deferred apply) and early review.
 */
export default function DoneTimeConfirmHost() {
  const [payload, setPayload] = useState<DoneTimeConfirmPayload | null>(null);
  const [summary, setSummary] = useState<TimeSummary | null>(null);
  const settledRef = useRef<(() => void) | null>(null);
  const committingRef = useRef(false);

  useEffect(() => {
    setDoneTimeConfirmListener((next, onSettled) => {
      committingRef.current = false;
      setPayload(next);
      settledRef.current = onSettled;
      setSummary(null);
      void fetchTimeSummary(next.activityId)
        .then((s) => {
          if (typeof (s as { dailyHoursMinutes?: number }).dailyHoursMinutes === 'number') {
            setDailyHoursMinutes((s as { dailyHoursMinutes: number }).dailyHoursMinutes);
          }
          const empty =
            s.pendingMinutes <= 0 && (!s.pendingSuggestions || s.pendingSuggestions.length === 0);
          if (empty && next.applyStatus) {
            void (async () => {
              try {
                await next.applyStatus!();
                next.onDecision?.(true);
              } catch {
                next.onDecision?.(false);
              } finally {
                setPayload(null);
                setSummary(null);
                settledRef.current?.();
                settledRef.current = null;
              }
            })();
            return;
          }
          if (empty) {
            next.onDecision?.(false);
            setPayload(null);
            settledRef.current?.();
            settledRef.current = null;
            return;
          }
          setSummary(s);
        })
        .catch(() => setSummary(null));
    });
    return () => setDoneTimeConfirmListener(null);
  }, []);

  const closeCancel = () => {
    if (committingRef.current) return;
    payload?.onDecision?.(false);
    setPayload(null);
    setSummary(null);
    settledRef.current?.();
    settledRef.current = null;
  };

  const afterCommit = async () => {
    committingRef.current = true;
    try {
      if (payload?.applyStatus) await payload.applyStatus();
      payload?.onDecision?.(true);
    } catch {
      payload?.onDecision?.(false);
    } finally {
      setPayload(null);
      setSummary(null);
      settledRef.current?.();
      settledRef.current = null;
      committingRef.current = false;
    }
  };

  return (
    <DoneTimeConfirmModal
      open={Boolean(payload) && Boolean(summary)}
      onClose={closeCancel}
      activityId={payload?.activityId || ''}
      activityKey={payload?.activityKey || ''}
      activityName={payload?.activityName || ''}
      summary={summary}
      keepSessionOpen={Boolean(payload?.keepSessionOpen)}
      dismissCancels
      onConfirmed={() => {
        void afterCommit();
      }}
      onNoTimeNeeded={() => {
        void afterCommit();
      }}
    />
  );
}
