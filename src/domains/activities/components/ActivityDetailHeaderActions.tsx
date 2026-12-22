import { useMemo, useState } from 'react';
import { Archive, Copy } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import { ARCHIVE_ITEM_COLOR } from './activity-actions-menu.constants';
import ActivityCloneModal from './ActivityCloneModal';

type Props = {
  activityId: string;
  workspaceId: string;
  summary: string;
  description?: string | null;
  /** When true, hide Clone/Archive (Q715.P5.4 → A). */
  isArchived?: boolean;
  onAfterArchive?: () => void;
  onAfterClone?: (result: { id?: string; key?: string; canonicalPath?: string }) => void | Promise<void>;
};

/** Clone + Archive icon buttons for activity detail chrome (NG-715-P5 Part 5). */
export default function ActivityDetailHeaderActions({
  activityId,
  workspaceId,
  summary,
  description,
  isArchived = false,
  onAfterArchive,
  onAfterClone,
}: Props) {
  const [cloneOpen, setCloneOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveChildren, setArchiveChildren] = useState(true);

  const archiveTargetIds = useMemo(
    () => (archiveOpen ? [activityId] : []),
    [archiveOpen, activityId],
  );

  const { warningBullets, loading: archiveImpactLoading } = useActivityArchiveImpact(
    archiveTargetIds,
    { workspaceId, enabled: archiveOpen && archiveTargetIds.length > 0 },
  );

  if (isArchived) return null;

  const openClone = () => setCloneOpen(true);

  const handleArchive = async () => {
    if (archiveLoading) return;
    setArchiveLoading(true);
    try {
      await archiveActivities([activityId], workspaceId, { includeChildren: archiveChildren });
      showToast({ variant: 'yellow', message: 'Activity archived', icon: { name: 'Archive' } });
      setArchiveOpen(false);
      setArchiveChildren(true);
      await onAfterArchive?.();
    } catch (e) {
      showToast({
        variant: 'red',
        message: e instanceof Error ? e.message : 'Failed to archive activity',
      });
    } finally {
      setArchiveLoading(false);
    }
  };

  return (
    <>
      <ActionIconButton icon={Copy} onClick={openClone} title="Clone activity" />
      <ActionIconButton
        icon={Archive}
        onClick={() => setArchiveOpen(true)}
        title="Archive activity"
        color={ARCHIVE_ITEM_COLOR}
      />

      {cloneOpen ? (
        <ActivityCloneModal
          activityId={activityId}
          defaultSummary={`${summary} (clone)`}
          defaultDescription={description || ''}
          onClose={() => setCloneOpen(false)}
          onCloned={async (result) => {
            setCloneOpen(false);
            await onAfterClone?.(result);
          }}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={archiveOpen}
        title="Archive activity?"
        requireTypedConfirm={false}
        message="Archived activities move to the workspace Archive and are hidden from lists and boards."
        itemLabel={summary}
        warningBullets={warningBullets}
        confirmExtraDisabled={archiveImpactLoading}
        confirmButtonLabel={archiveLoading ? 'Archiving…' : 'Archive'}
        loading={archiveLoading}
        checkbox={{
          label: 'Archive children',
          checked: archiveChildren,
          onChange: setArchiveChildren,
        }}
        onConfirm={() => void handleArchive()}
        onCancel={() => {
          if (archiveLoading) return;
          setArchiveOpen(false);
          setArchiveChildren(true);
        }}
      />
    </>
  );
}
