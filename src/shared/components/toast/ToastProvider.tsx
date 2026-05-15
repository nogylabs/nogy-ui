import { useEffect, useRef, useState } from 'react';
import type { ToastPayload } from './toast-types';
import { TOAST_DEFAULT_DURATION_MS } from './toast-types';
import { setToastImpl } from './toast-api';
import ToastHost from './ToastHost';

export default function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimer = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };

    setToastImpl((payload) => {
      clearTimer();
      if (!payload) {
        setToast(null);
        return;
      }
      setToast(payload);
      const ms = payload.durationMs ?? TOAST_DEFAULT_DURATION_MS[payload.variant];
      timeoutRef.current = setTimeout(() => {
        setToast(null);
        timeoutRef.current = null;
      }, ms);
    });

    return () => {
      clearTimer();
      setToastImpl(null);
    };
  }, []);

  return (
    <>
      {children}
      <ToastHost toast={toast} />
    </>
  );
}
