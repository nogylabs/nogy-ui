import { useMemo, useState } from 'react';
import type { WikiTreeNode } from '../api/wiki-api';
import {
  collectAllPageIds,
  collectWikiDescendantIds,
  findWikiHomePage,
  findWikiTreeNode,
  WIKI_HOME_TITLE,
} from '../utils/wiki-tree';
import WikiPagePickerModal, { type WikiPagePickerItem } from './WikiPagePickerModal';

type Props = {
  open: boolean;
  workspaceId: string;
  pageId: string;
  pageTitle: string;
  tree: WikiTreeNode[];
  onClose: () => void;
  onConfirm: (newParentId: string) => Promise<void>;
};

export default function WikiChangeParentModal({
  open,
  workspaceId,
  pageId,
  pageTitle,
  tree,
  onClose,
  onConfirm,
}: Props) {
  const [submitting, setSubmitting] = useState(false);

  const excluded = useMemo(() => {
    const node = findWikiTreeNode(tree, pageId);
    return node ? collectWikiDescendantIds(node) : new Set([pageId]);
  }, [tree, pageId]);

  const validPageIds = useMemo(() => collectAllPageIds(tree), [tree]);

  const pinnedItems = useMemo((): WikiPagePickerItem[] => {
    const wikiHome = findWikiHomePage(tree);
    if (!wikiHome || excluded.has(wikiHome.id)) return [];
    return [
      {
        pageId: wikiHome.id,
        title: WIKI_HOME_TITLE,
        workspaceName: 'Current workspace',
        subtitle: 'Move under workspace root',
      },
    ];
  }, [excluded, tree]);

  return (
    <WikiPagePickerModal
      open={open}
      title="Change parent"
      subtitle={`Search for the new parent page for “${pageTitle}”.`}
      workspaceId={workspaceId}
      confirmLabel="Change parent"
      excludePageIds={excluded}
      validPageIds={validPageIds}
      pinnedItems={pinnedItems}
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
