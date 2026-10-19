import { useEffect, useMemo, useState } from 'react';
import { fetchActivityArchiveImpact } from '../../workspaces/api/archive-api';
import {
  activityArchiveWarningBullets,
  type ActivityArchiveImpact,
} from '../lib/activity-archive-modal.utils';

type Options = {
  workspaceId?: string;
  enabled?: boolean;
};

export function useActivityArchiveImpact(activityIds: string[], options?: Options) {
  const [impact, setImpact] = useState<ActivityArchiveImpact | null>(null);
  const [loading, setLoading] = useState(false);
  const idsKey = activityIds.join(',');

  useEffect(() => {
    const ids = idsKey ? idsKey.split(',').filter(Boolean) : [];
    if (!options?.enabled || ids.length === 0) {
      setImpact(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetchActivityArchiveImpact(ids, options.workspaceId)
      .then((data) => {
        if (!cancelled) setImpact(data);
      })
      .catch(() => {
        if (!cancelled) setImpact(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey, options?.enabled, options?.workspaceId]);

  const warningBullets = useMemo(
    () => activityArchiveWarningBullets(impact, loading),
    [impact, loading],
  );

  return { impact, loading, warningBullets };
}
