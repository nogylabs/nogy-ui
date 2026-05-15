import type { ToastPayload } from './toast-types';

type Impl = (payload: ToastPayload | null) => void;

let impl: Impl | null = null;

/** @internal Used by ToastProvider only */
export function setToastImpl(fn: Impl | null) {
  impl = fn;
}

export function showToast(payload: ToastPayload) {
  impl?.(payload);
}

export function dismissToast() {
  impl?.(null);
}
