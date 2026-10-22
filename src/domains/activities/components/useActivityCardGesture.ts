import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

const LONG_PRESS_MS = 500;
const CANCEL_MOVE_PX = 10;
const HORIZONTAL_LOCK_PX = 12;
const REVEAL_PX = 56;

type Options = {
  disabled?: boolean;
  onOpen: () => void;
  onLongPress: () => void;
  onRevealActions: () => void;
};

export function useActivityCardGesture({ disabled, onOpen, onLongPress, onRevealActions }: Options) {
  const startRef = useRef<{ x: number; y: number; pointerId: number; timer: number } | null>(null);
  const suppressClickRef = useRef(false);
  const lockedRef = useRef<'x' | 'y' | null>(null);
  const [offsetX, setOffsetX] = useState(0);
  const reduced =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const reset = () => {
    const start = startRef.current;
    if (start) window.clearTimeout(start.timer);
    startRef.current = null;
    lockedRef.current = null;
    setOffsetX(0);
  };

  return {
    offsetX: reduced ? 0 : offsetX,
    handlers: {
      onPointerDown: (event: PointerEvent) => {
        if (disabled || event.button !== 0) return;
        const timer = window.setTimeout(() => {
          suppressClickRef.current = true;
          onLongPress();
          reset();
        }, LONG_PRESS_MS);
        startRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, timer };
        lockedRef.current = null;
      },
      onPointerMove: (event: PointerEvent) => {
        const start = startRef.current;
        if (!start || start.pointerId !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (!lockedRef.current && (Math.abs(dx) > CANCEL_MOVE_PX || Math.abs(dy) > CANCEL_MOVE_PX)) {
          window.clearTimeout(start.timer);
        }
        if (!lockedRef.current && Math.abs(dx) >= HORIZONTAL_LOCK_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
          lockedRef.current = 'x';
        } else if (!lockedRef.current && Math.abs(dy) >= HORIZONTAL_LOCK_PX) {
          lockedRef.current = 'y';
        }
        if (lockedRef.current === 'x' && !reduced) setOffsetX(Math.max(-72, Math.min(72, dx)));
      },
      onPointerUp: (event: PointerEvent) => {
        const start = startRef.current;
        if (!start || start.pointerId !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const revealed = lockedRef.current === 'x' && Math.abs(dx) >= REVEAL_PX;
        window.clearTimeout(start.timer);
        startRef.current = null;
        lockedRef.current = null;
        setOffsetX(0);
        if (revealed) {
          suppressClickRef.current = true;
          onRevealActions();
          return;
        }
      },
      onPointerCancel: () => reset(),
      onClick: (event: MouseEvent) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onOpen();
      },
    },
  };
}
