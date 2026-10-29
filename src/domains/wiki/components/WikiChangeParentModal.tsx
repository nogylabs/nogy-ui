import { useEffect, useMemo, useState } from 'react';
import {
  fetchWikiBranch,
  type WikiTreeNode,
} from '../api/wiki-api';
import { WIKI_HOME_TITLE } from '../utils/wiki-tree';
import WikiPagePickerModal, { type WikiPagePickerItem } from './WikiPagePickerModal';

type Props = {
  open: boolean;
  workspaceId: string;
  pageId: string;
  pageTitle: string;
  /** Loaded navigation tree (partial under lazy nav). Used only as a soft exclude hint. */
  tree: WikiTreeNode[];
  onClose: () => void;
  onConfirm: (newParentId: string) => Promise<void>;
};

/** Search-driven change-parent; server cycle checks remain authoritative (NG-734-P17). */
export default function WikiChangeParentModal({
  open,
  workspaceId,
  pageId,
  pageTitle,
  tree: _tree,
  onClose,
  onConfirm,
}: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [homePinned, setHomePinned] = useState<WikiPagePickerItem[]>([]);

  useEffect(() => {
    if (!open) return;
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
            workspaceName: 'Current workspace',
            subtitle: 'Move under workspace root',
          },
        ]);
      } catch {
        if (!cancelled) setHomePinned([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, workspaceId, pageId]);

  const excluded = useMemo(() => new Set([pageId]), [pageId]);

  return (
    <WikiPagePickerModal
      open={open}
      title="Change parent"
      subtitle={`Search for the new parent page for “${pageTitle}”.`}
      workspaceId={workspaceId}
      confirmLabel="Change parent"
      excludePageIds={excluded}
      pinnedItems={homePinned}
      submitting={submitting}
      onClose={onClose}
      onConfirm={async (newParentId) => {
        setSubmitting(true);
        try {
          await onConfirm(newParentId);
        } finally {
          setSubmitting(false);
        }
      }}
    />
  );
}
