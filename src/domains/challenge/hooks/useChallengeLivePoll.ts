import { useCallback, useEffect, useState } from 'react';
import { ChallengeLiveDto, fetchAdminLive } from '../api/challenges.api';

export function useChallengeLivePoll(challengeId: string, intervalMs = 3000) {
  const [live, setLive] = useState<ChallengeLiveDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchAdminLive(challengeId);
      setLive(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Poll failed');
    }
  }, [challengeId]);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, intervalMs);
    return () => window.clearInterval(id);
  }, [refresh, intervalMs]);

  return { live, error, refresh };
}
