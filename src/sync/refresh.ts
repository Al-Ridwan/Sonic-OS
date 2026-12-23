import { useEffect, useRef } from 'react';

export const SYNC_APPLIED_EVENT = 'sonic-os-sync-applied';

export function emitSyncApplied(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(SYNC_APPLIED_EVENT));
}

/** Re-read synced localStorage when cloud pull, reconnect, or another tab updates data. */
export function useSyncRefresh(onRefresh: () => void): void {
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    const handler = () => onRefreshRef.current();
    window.addEventListener(SYNC_APPLIED_EVENT, handler);
    return () => window.removeEventListener(SYNC_APPLIED_EVENT, handler);
  }, []);
}
