import { Plus } from 'lucide-react';
import type { WikiTreeNode as WikiTreeNodeDto } from '../api/wiki-api';
import WikiTreeNodeRow from './WikiTreeNode';

type Props = {
  nodes: WikiTreeNodeDto[];
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  onSelect: (pageId: string) => void;
  onCreateChild: (parentPageId: string | null) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string, title: string) => void;
};

export default function WikiTree({
  nodes,
  selectedPageId,
  canEdit,
  canManage,
  onSelect,
  onCreateChild,
  onDuplicate,
  onDelete,
}: Props) {
  return (
    <>
      {nodes.map((node) => (
        <WikiTreeNodeRow
          key={node.id}
          node={node}
          depth={0}
          selectedPageId={selectedPageId}
          canEdit={canEdit}
          canManage={canManage}
          onSelect={onSelect}
          onNewSubPage={onCreateChild}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ))}
    </>
  );
}

export function WikiSidebarFooterNewPage({
  canEdit,
  onCreate,
}: {
  canEdit: boolean;
  onCreate: () => void;
}) {
  if (!canEdit) return null;
  return (
    <button type="button" className="wiki-sidebar-footer-btn" onClick={onCreate}>
      <Plus size={14} />
      New page
    </button>
  );
}
