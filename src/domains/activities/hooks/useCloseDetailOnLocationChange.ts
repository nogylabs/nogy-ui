import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

function locationKey(pathname: string, search: string, hash: string): string {
  return `${pathname}${search}${hash}`;
}

/**
 * Clears detail selection as soon as the browser URL changes (path, query, or hash),
 * including back/forward. Does not fire on the initial mount key.
 */
export function useCloseDetailOnLocationChange(onClose: () => void): void {
  const location = useLocation();
  const key = locationKey(location.pathname, location.search, location.hash);
  const prevKeyRef = useRef(key);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (prevKeyRef.current === key) return;
    prevKeyRef.current = key;
    onCloseRef.current();
  }, [key]);
}
