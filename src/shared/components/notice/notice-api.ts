import type { ConfirmPayload, NoticePayload } from './notice-types';

type NoticeImpl = (payload: NoticePayload | null) => void;
type ConfirmImpl = (payload: ConfirmPayload) => Promise<boolean>;

let noticeImpl: NoticeImpl | null = null;
let confirmImpl: ConfirmImpl | null = null;

/** @internal NoticeProvider only */
export function setNoticeImpl(fn: NoticeImpl | null) {
  noticeImpl = fn;
}

/** @internal NoticeProvider only */
export function setConfirmImpl(fn: ConfirmImpl | null) {
  confirmImpl = fn;
}

/** Non-blocking info / warning / error modal (replaces `alert`). */
export function showNotice(payload: NoticePayload) {
  noticeImpl?.(payload);
}

export function dismissNotice() {
  noticeImpl?.(null);
}

/** Blocking confirm modal (replaces `confirm`). Resolves true if confirmed. */
export function showConfirm(payload: ConfirmPayload): Promise<boolean> {
  if (!confirmImpl) return Promise.resolve(false);
  return confirmImpl(payload);
}
