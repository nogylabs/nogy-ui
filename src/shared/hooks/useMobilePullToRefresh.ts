import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 96;

type Options = {
  enabled?: boolean;
  refreshing?: boolean;
  onRefresh: () => void | Promise<void>;
  /** Scrollable element that receives touch listeners (non-passive move). */
  scrollRef: RefObject<HTMLElement | null>;
};

/**
 * Pull-to-refresh when the scroller is at scrollTop 0 (NG-726-P17).
 * Uses non-passive touchmove so overscroll can be intercepted.
 */
export default function useMobilePullToRefresh({
  enabled = true,
  refreshing = false,
  onRefresh,
  scrollRef,
}: Options) {
  const startYRef = useRef<number | null>(null);
  const armedRef = useRef(false);
  const refreshingRef = useRef(refreshing);
  const onRefreshRef = useRef(onRefresh);
  const [pullPx, setPullPx] = useState(0);
  const [armed, setArmed] = useState(false);

  refreshingRef.current = refreshing;
  onRefreshRef.current = onRefresh;

  const reset = useCallback(() => {
    startYRef.current = null;
    armedRef.current = false;
    setPullPx(0);
    setArmed(false);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !enabled) return;

    const onTouchStart = (event: TouchEvent) => {
      if (refreshingRef.current) return;
      if (el.scrollTop > 0) {
        startYRef.current = null;
        return;
      }
      startYRef.current = event.touches[0]?.clientY ?? null;
      armedRef.current = false;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (refreshingRef.current || startYRef.current == null) return;
      if (el.scrollTop > 0) {
        startYRef.current = null;
        armedRef.current = false;
        setPullPx(0);
        setArmed(false);
        return;
      }
      const y = event.touches[0]?.clientY ?? startYRef.current;
      const delta = y - startYRef.current;
      if (delta <= 0) {
        setPullPx(0);
        setArmed(false);
        armedRef.current = false;
        return;
      }
      const next = Math.min(MAX_PULL_PX, delta * 0.55);
      const nextArmed = next >= THRESHOLD_PX;
      setPullPx(next);
      setArmed(nextArmed);
      armedRef.current = nextArmed;
      if (delta > 8) event.preventDefault();
    };

    const onTouchEnd = () => {
      const shouldRefresh = armedRef.current && !refreshingRef.current;
      startYRef.current = null;
      armedRef.current = false;
      setPullPx(0);
      setArmed(false);
      if (shouldRefresh) void onRefreshRef.current();
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [enabled, reset, scrollRef]);

  const indicatorStyle: CSSProperties = {
    height: pullPx || (refreshing ? 36 : 0),
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    overflow: 'hidden',
    color: '#667085',
    fontSize: 12,
    fontWeight: 600,
    pointerEvents: 'none',
  };

  const indicatorLabel = refreshing
    ? 'Refreshing…'
    : armed
      ? 'Release to refresh'
      : pullPx > 8
        ? 'Pull to refresh'
        : '';

  return { indicatorStyle, indicatorLabel };
}
