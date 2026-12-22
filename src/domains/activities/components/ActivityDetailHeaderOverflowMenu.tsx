import { useMemo, useState } from 'react';
import { Archive, Copy, ExternalLink, FolderInput, MoreVertical } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import {
  ARCHIVE_ITEM_COLOR,
  activityActionsMenuItemStyle,
  activityActionsMenuPanelStyle,
} from './activity-actions-menu.constants';
import ActivityCloneModal from './ActivityCloneModal';
import ActivityMoveModal from './ActivityMoveModal';
import type { ActivityMovePreferredParent } from './ActivityMovePanel';

type Props = {
  activityId: string;
  workspaceId: string;
  summary: string;
  description?: string | null;
  isArchived?: boolean;
  preferredParent?: ActivityMovePreferredParent | null;
  onExpand?: () => void;
  onAfterArchive?: () => void;
  onAfterClone?: (result: { id?: string; key?: string; canonicalPath?: string }) => void | Promise<void>;
  onAfterMove?: () => void | Promise<void>;
  canMove?: boolean;
  canCreate?: boolean;
  canArchive?: boolean;
};

/**
 * Detail panel/modal overflow (…): Open full view, Move, Clone, Archive.
 * Reuses existing Clone modal + Move modal + archive path (NGDEV-372-P4 / Q372.3).
 */
export default function ActivityDetailHeaderOverflowMenu({
  activityId,
  workspaceId,
  summary,
  description,
  isArchived = false,
  preferredParent = null,
  onExpand,
  onAfterArchive,
  onAfterClone,
  onAfterMove,
  canMove = true,
  canCreate = true,
  canArchive = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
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

  const closeMenu = () => setOpen(false);
  const hasWriteItems =
    Boolean(onExpand) || (!isArchived && (canMove || canCreate || canArchive));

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
      <div style={{ position: 'relative' }}>
        {hasWriteItems ? (
        <ActionIconButton
          icon={MoreVertical}
          onClick={() => setOpen((v) => !v)}
          title="More actions"
        />
        ) : null}
        {open ? (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }} onClick={closeMenu} />
            <div
              role="menu"
              style={{
                ...activityActionsMenuPanelStyle,
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: 8,
                zIndex: 1001,
                minWidth: 200,
              }}
            >
              {onExpand ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu();
                    onExpand();
                  }}
                  style={activityActionsMenuItemStyle}
                >
                  <ExternalLink size={16} color="#667085" />
                  Open full view
                </button>
              ) : null}
              {!isArchived ? (
                <>
                  {canMove ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        setMoveOpen(true);
                      }}
                      style={activityActionsMenuItemStyle}
                      title="Move to another workspace"
                    >
                      <FolderInput size={16} color="#667085" />
                      Move
                    </button>
                  ) : null}
                  {canCreate ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        setCloneOpen(true);
                      }}
                      style={activityActionsMenuItemStyle}
                      title="Clone activity"
                    >
                      <Copy size={16} color="#667085" />
                      Clone
                    </button>
                  ) : null}
                  {canArchive ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        setArchiveOpen(true);
                      }}
                      style={activityActionsMenuItemStyle}
                    >
                      <Archive size={16} color={ARCHIVE_ITEM_COLOR} />
                      <span style={{ color: ARCHIVE_ITEM_COLOR }}>Archive</span>
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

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

      <ActivityMoveModal
        open={moveOpen}
        activityIds={moveOpen ? [activityId] : []}
        preferredWorkspaceId={workspaceId || null}
        preferredParent={preferredParent}
        hierarchy={
          preferredParent?.id
            ? { hasParent: true, childCount: 0 }
            : null
        }
        onClose={() => setMoveOpen(false)}
        onMoved={async () => {
          // Success toast (with target workspace name) comes from ActivityMovePanel.
          await onAfterMove?.();
        }}
      />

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
