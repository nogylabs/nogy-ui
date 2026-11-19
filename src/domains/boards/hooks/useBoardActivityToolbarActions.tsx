import { useMemo, useState, type ReactNode } from 'react';
import ActivityActionsDropdown from '../../activities/components/ActivityActionsDropdown';
import ActivityChangeStatusModal from '../../activities/components/ActivityChangeStatusModal';
import ActivityCloneModal from '../../activities/components/ActivityCloneModal';
import ActivityMoveModal from '../../activities/components/ActivityMoveModal';
import { useActivityArchiveImpact } from '../../activities/hooks/useActivityArchiveImpact';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useBoardActivitySelection } from './useBoardActivitySelection';

export type BoardToolbarActivity = {
  id: string;
  summary: string;
  description?: string | null;
  activityType?: { id?: string; key: string; name: string } | null;
  currentStatus?: { id?: string; key: string; name: string; category?: string } | null;
};

type Args = {
  workspaceId: string;
  visibleActivities: BoardToolbarActivity[];
  onAfterArchive: () => void | Promise<void>;
  onAfterClone?: () => void | Promise<void>;
  onAfterMove?: () => void | Promise<void>;
  onAfterStatus?: () => void | Promise<void>;
};

/** Shared board toolbar Actions (Move + Status + Clone + Archive) — NGDEV-372-P3/P6. */
export function useBoardActivityToolbarActions({
  workspaceId,
  visibleActivities,
  onAfterArchive,
  onAfterClone,
  onAfterMove,
  onAfterStatus,
}: Args) {
  const visibleActivityIds = useMemo(
    () => visibleActivities.map((a) => a.id),
    [visibleActivities],
  );
  const boardSelection = useBoardActivitySelection(visibleActivityIds);

  const [actionsOpen, setActionsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [cloneActivityId, setCloneActivityId] = useState<string | null>(null);
  const [cloneSummary, setCloneSummary] = useState('');
  const [cloneDescription, setCloneDescription] = useState('');
  const [moveOpen, setMoveOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  const openClone = (id: string) => {
    const row = visibleActivities.find((a) => a.id === id);
    setCloneActivityId(id);
    setCloneSummary(row ? `${row.summary} (clone)` : '');
    setCloneDescription(row?.description || '');
  };

  const handleToolbarClone = () => {
    if (boardSelection.selectedVisibleIds.length !== 1) return;
    openClone(boardSelection.selectedVisibleIds[0]);
  };

  const handleToolbarMove = () => {
    // NGDEV-372-P8 — Move allowed for N≥1; shared destination type/status for all selected.
    if (boardSelection.selectedVisibleIds.length < 1) return;
    setMoveOpen(true);
  };

  const handleToolbarStatus = () => {
    if (boardSelection.selectedVisibleIds.length < 1) return;
    setStatusOpen(true);
  };

  const { warningBullets: archiveWarningBullets, loading: archiveImpactLoading } =
    useActivityArchiveImpact(boardSelection.selectedVisibleIds, {
      workspaceId,
      enabled: archiveOpen && boardSelection.selectedVisibleIds.length > 0,
    });

  const moveIds =
    moveOpen && boardSelection.selectedVisibleIds.length >= 1
      ? [...boardSelection.selectedVisibleIds]
      : [];

  const statusActivities = useMemo(() => {
    if (!statusOpen) return [];
    const selected = new Set(boardSelection.selectedVisibleIds);
    return visibleActivities.filter((a) => selected.has(a.id));
  }, [statusOpen, boardSelection.selectedVisibleIds, visibleActivities]);

  const toolbarExtra: ReactNode = (
    <ActivityActionsDropdown
      selectionCount={boardSelection.selectedVisibleIds.length}
      open={actionsOpen}
      onOpenChange={setActionsOpen}
      onMove={handleToolbarMove}
      onStatus={handleToolbarStatus}
      onClone={handleToolbarClone}
      onArchive={() => setArchiveOpen(true)}
      moveDisabled={boardSelection.selectedVisibleIds.length < 1}
      moveDisabledTitle="Select one or more activities to move"
      cloneDisabled={boardSelection.selectedVisibleIds.length !== 1}
      cloneDisabledTitle="Select exactly one activity to clone"
    />
  );

  const modals: ReactNode = (
    <>
      <ConfirmDeleteModal
        isOpen={archiveOpen}
        title={
          boardSelection.selectedVisibleIds.length === 1
            ? 'Archive activity?'
            : `Archive ${boardSelection.selectedVisibleIds.length} items?`
        }
        requireTypedConfirm={false}
        message="Archived activities move to the workspace Archive and are removed from this board."
        warningBullets={archiveWarningBullets}
        confirmExtraDisabled={archiveImpactLoading}
        itemLabel={
          boardSelection.selectedVisibleIds.length === 1
            ? visibleActivities.find((a) => a.id === boardSelection.selectedVisibleIds[0])?.summary ?? ''
            : `${boardSelection.selectedVisibleIds.length} activities`
        }
        confirmButtonLabel={archiveLoading ? 'Archiving…' : 'Archive'}
        loading={archiveLoading}
        onCancel={() => !archiveLoading && setArchiveOpen(false)}
        onConfirm={async () => {
          if (!workspaceId || boardSelection.selectedVisibleIds.length === 0) return;
          setArchiveLoading(true);
          try {
            await archiveActivities(boardSelection.selectedVisibleIds, workspaceId);
            showToast({ variant: 'yellow', message: 'Activity archived', icon: { name: 'Archive' } });
            setArchiveOpen(false);
            boardSelection.clear();
            await onAfterArchive();
          } catch (e) {
            showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Archive failed' });
          } finally {
            setArchiveLoading(false);
          }
        }}
      />
      <ActivityCloneModal
        activityId={cloneActivityId}
        defaultSummary={cloneSummary}
        defaultDescription={cloneDescription}
        onClose={() => setCloneActivityId(null)}
        onCloned={async () => {
          await onAfterClone?.();
        }}
      />
      <ActivityMoveModal
        open={moveOpen}
        activityIds={moveIds}
        preferredWorkspaceId={workspaceId}
        onClose={() => setMoveOpen(false)}
        onMoved={async () => {
          boardSelection.clear();
          await onAfterMove?.();
        }}
      />
      <ActivityChangeStatusModal
        open={statusOpen}
        activities={statusActivities}
        onClose={() => setStatusOpen(false)}
        onChanged={async () => {
          boardSelection.clear();
          await onAfterStatus?.();
        }}
      />
    </>
  );

  return {
    boardSelection,
    toolbarExtra,
    modals,
  };
}
