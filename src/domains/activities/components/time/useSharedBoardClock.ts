import { useEffect, useState } from 'react';

/**
 * One shared tick for all card live counters in a view (NGDEV-403-P3).
 * Avoids per-card intervals / polling.
 */
export function useSharedBoardClock(enabled: boolean, intervalMs = 1000): number {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    const onVis = () => {
      if (document.visibilityState === 'visible') setNowMs(Date.now());
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled, intervalMs]);

  return nowMs;
}
