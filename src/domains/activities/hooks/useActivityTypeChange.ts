import { useCallback, useState } from 'react';
import type { TargetFlowStatus } from '../components/ActivityChangeTypeStatusModal';
import { showNotice } from '../../../shared/components/notice';

type PreviewResponse = {
  sameFlow: boolean;
  requiresStatusPick: boolean;
  targetStatuses: TargetFlowStatus[];
};

export function useActivityTypeChange(params: {
  activityId: string;
  onSuccess: () => void | Promise<void>;
}) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [pendingTypeId, setPendingTypeId] = useState<string | null>(null);
  const [pendingTypeName, setPendingTypeName] = useState<string>('');
  const [targetStatuses, setTargetStatuses] = useState<TargetFlowStatus[]>([]);
  const [saving, setSaving] = useState(false);

  const patchType = useCallback(
    async (targetActivityTypeId: string, currentStatusId?: string) => {
      const token = localStorage.getItem('token');
      const body: Record<string, string> = { activityTypeId: targetActivityTypeId };
      if (currentStatusId) body.currentStatusId = currentStatusId;
      const res = await fetch(`${base}/api/activities/${params.activityId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to change activity type');
      }
      await params.onSuccess();
    },
    [base, params],
  );

  const handleSelectType = useCallback(
    async (targetActivityTypeId: string, targetTypeName?: string) => {
      if (!targetActivityTypeId) return;
      setSaving(true);
      try {
        const token = localStorage.getItem('token');
        const previewRes = await fetch(
          `${base}/api/activities/${params.activityId}/type-change-preview?targetActivityTypeId=${encodeURIComponent(targetActivityTypeId)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!previewRes.ok) {
          const err = await previewRes.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to preview type change');
        }
        const preview = (await previewRes.json()) as PreviewResponse;
        if (preview.sameFlow || !preview.requiresStatusPick) {
          await patchType(targetActivityTypeId);
          return;
        }
        setPendingTypeId(targetActivityTypeId);
        setPendingTypeName(targetTypeName || '');
        setTargetStatuses(preview.targetStatuses || []);
        setStatusModalOpen(true);
      } catch (e) {
        console.error(e);
        showNotice({ variant: 'warning', message: e instanceof Error ? e.message : 'Failed to change activity type' });
      } finally {
        setSaving(false);
      }
    },
    [base, params.activityId, patchType],
  );

  const confirmStatus = useCallback(
    async (statusId: string) => {
      if (!pendingTypeId) return;
      setSaving(true);
      try {
        await patchType(pendingTypeId, statusId);
        setStatusModalOpen(false);
        setPendingTypeId(null);
      } catch (e) {
        console.error(e);
        showNotice({ variant: 'warning', message: e instanceof Error ? e.message : 'Failed to change activity type' });
      } finally {
        setSaving(false);
      }
    },
    [pendingTypeId, patchType],
  );

  const cancelStatusModal = useCallback(() => {
    setStatusModalOpen(false);
    setPendingTypeId(null);
  }, []);

  return {
    handleSelectType,
    statusModalOpen,
    targetStatuses,
    pendingTypeName,
    saving,
    confirmStatus,
    cancelStatusModal,
  };
}
