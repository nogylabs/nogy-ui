import { useEffect, useRef, useState } from 'react';
import type { ConfirmPayload, NoticePayload } from './notice-types';
import { setConfirmImpl, setNoticeImpl } from './notice-api';
import { ConfirmModal, NoticeModal } from './NoticeHost';

export default function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<NoticePayload | null>(null);
  const [confirm, setConfirm] = useState<ConfirmPayload | null>(null);
  const resolveRef = useRef<((ok: boolean) => void) | null>(null);

  useEffect(() => {
    setNoticeImpl((payload) => setNotice(payload));
    setConfirmImpl(
      (payload) =>
        new Promise<boolean>((resolve) => {
          resolveRef.current = resolve;
          setConfirm(payload);
        }),
    );
    return () => {
      setNoticeImpl(null);
      setConfirmImpl(null);
    };
  }, []);

  const finishConfirm = (ok: boolean) => {
    setConfirm(null);
    const resolve = resolveRef.current;
    resolveRef.current = null;
    resolve?.(ok);
  };

  return (
    <>
      {children}
      <NoticeModal notice={notice} onDismiss={() => setNotice(null)} />
      <ConfirmModal confirm={confirm} onResolve={finishConfirm} />
    </>
  );
}
