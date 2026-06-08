import { useCallback, useEffect, useState } from 'react';
import {
  createRelationship,
  deleteRelationship,
  fetchActivityRelationshipImpact,
  fetchActivityRelationships,
  type ActivityRelationships,
  type CreateRelationshipInput,
  type RelationshipImpact,
} from '../api/relationships-api';

type UseActivityRelationshipsResult = {
  relationships: ActivityRelationships | null;
  impact: RelationshipImpact | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  reload: () => Promise<void>;
  addRelationship: (input: CreateRelationshipInput) => Promise<{ parentChildWarning: boolean }>;
  removeRelationship: (relationshipId: string) => Promise<void>;
};

export function useActivityRelationships(activityId?: string): UseActivityRelationshipsResult {
  const [relationships, setRelationships] = useState<ActivityRelationships | null>(null);
  const [impact, setImpact] = useState<RelationshipImpact | null>(null);
  const [loading, setLoading] = useState(Boolean(activityId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activityId) {
      setRelationships(null);
      setImpact(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [relationshipsData, impactData] = await Promise.all([
        fetchActivityRelationships(activityId),
        fetchActivityRelationshipImpact(activityId),
      ]);
      setRelationships(relationshipsData);
      setImpact(impactData);
    } catch (err) {
      setRelationships(null);
      setImpact(null);
      setError(err instanceof Error ? err.message : 'Failed to load relationships');
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const addRelationshipAndRefresh = useCallback(
    async (input: CreateRelationshipInput) => {
      setSaving(true);
      setError(null);
      try {
        const result = await createRelationship(input);
        await load();
        return { parentChildWarning: result.parentChildWarning };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to add relationship';
        setError(message);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [load]
  );

  const removeRelationshipAndRefresh = useCallback(
    async (relationshipId: string) => {
      setSaving(true);
      setError(null);
      try {
        await deleteRelationship(relationshipId);
        await load();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remove relationship';
        setError(message);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [load]
  );

  return {
    relationships,
    impact,
    loading,
    saving,
    error,
    reload: load,
    addRelationship: addRelationshipAndRefresh,
    removeRelationship: removeRelationshipAndRefresh,
  };
}
