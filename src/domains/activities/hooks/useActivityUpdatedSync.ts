import { useEffect } from 'react';
import { subscribeActivityUpdated } from '../lib/activity-updated-bridge';

/** Refetch or patch the host list/board when the detail panel saves an activity. */
export function useActivityUpdatedSync(refetch: () => void | Promise<void>): void {
  useEffect(() => {
    return subscribeActivityUpdated(() => {
      void refetch();
    });
  }, [refetch]);
}
