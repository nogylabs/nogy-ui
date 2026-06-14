import { useMemo, useState, type ReactNode } from 'react';
import ActivityActionsDropdown from '../../activities/components/ActivityActionsDropdown';
import ActivityCloneModal from '../../activities/components/ActivityCloneModal';
import { useActivityArchiveImpact } from '../../activities/hooks/useActivityArchiveImpact';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useBoardActivitySelection } from './useBoardActivitySelection';

export type BoardToolbarActivity = {
  id: string;
  summary: string;
  description?: string | null;
};

type Args = {
  workspaceId: string;
  visibleActivities: BoardToolbarActivity[];
  onAfterArchive: () => void | Promise<void>;
  onAfterClone?: () => void | Promise<void>;
};

/** Shared board toolbar Actions (Clone + Archive) + selection — NG-715-P10. */
export function useBoardActivityToolbarActions({
  workspaceId,
  visibleActivities,
  onAfterArchive,
  onAfterClone,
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

  const { warningBullets: archiveWarningBullets, loading: archiveImpactLoading } =
    useActivityArchiveImpact(boardSelection.selectedVisibleIds, {
      workspaceId,
      enabled: archiveOpen && boardSelection.selectedVisibleIds.length > 0,
    });

  const toolbarExtra: ReactNode = (
    <ActivityActionsDropdown
      selectionCount={boardSelection.selectedVisibleIds.length}
      open={actionsOpen}
      onOpenChange={setActionsOpen}
      onClone={handleToolbarClone}
      onArchive={() => setArchiveOpen(true)}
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
    </>
  );

  return {
    boardSelection,
    toolbarExtra,
    modals,
  };
}
