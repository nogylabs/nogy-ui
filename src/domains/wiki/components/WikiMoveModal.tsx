import { useEffect, useMemo, useState } from 'react';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import { fetchWikiBranch } from '../api/wiki-api';
import { WIKI_HOME_TITLE } from '../utils/wiki-tree';
import WikiPagePickerModal, { type WikiPagePickerItem } from './WikiPagePickerModal';

type Props = {
  open: boolean;
  pageId: string;
  pageTitle: string;
  currentWorkspaceId: string;
  workspaces: WorkspaceSelectorOption[];
  onClose: () => void;
  onConfirm: (targetWorkspaceId: string, parentPageId: string) => Promise<void>;
};

/** Change-parent dialog with a workspace selector. Current workspace starts selected. */
export default function WikiMoveModal({
  open,
  pageId,
  pageTitle,
  currentWorkspaceId,
  workspaces,
  onClose,
  onConfirm,
}: Props) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(currentWorkspaceId);
  const [submitting, setSubmitting] = useState(false);
  const [homePinned, setHomePinned] = useState<WikiPagePickerItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setWorkspaceId(currentWorkspaceId);
  }, [open, currentWorkspaceId]);

  const workspaceLabel = useMemo(() => {
    if (!workspaceId) return 'Select a workspace';
    return workspaces.find((workspace) => workspace.id === workspaceId)?.name || 'Selected workspace';
  }, [workspaceId, workspaces]);

  useEffect(() => {
    if (!open || !workspaceId) {
      setHomePinned([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const root = await fetchWikiBranch(workspaceId, { parentId: 'root', limit: 50 });
        if (cancelled) return;
        const home = root.items.find((item) => item.title === WIKI_HOME_TITLE);
        if (!home || home.id === pageId) {
          setHomePinned([]);
          return;
        }
        setHomePinned([
          {
            pageId: home.id,
            title: WIKI_HOME_TITLE,
            workspaceName: workspaceLabel,
            subtitle: 'Workspace root',
          },
        ]);
      } catch {
        if (!cancelled) setHomePinned([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, workspaceId, pageId, workspaceLabel]);

  const excluded = useMemo(() => new Set([pageId]), [pageId]);

  return (
    <WikiPagePickerModal
      open={open}
      title="Move"
      subtitle={`Choose a workspace and parent for “${pageTitle}”. Child pages move with this page.`}
      workspaceId={workspaceId ?? ''}
      workspaces={workspaces}
      workspaceLabel={workspaceLabel}
      onWorkspaceChange={setWorkspaceId}
      confirmLabel="Move"
      excludePageIds={excluded}
      pinnedItems={homePinned}
      submitting={submitting}
      onClose={onClose}
      onConfirm={async (parentPageId) => {
        if (!workspaceId) return;
        setSubmitting(true);
        try {
          await onConfirm(workspaceId, parentPageId);
        } finally {
          setSubmitting(false);
        }
      }}
    />
  );
}
