import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import type { WikiTreeNode as WikiTreeNodeDto } from '../api/wiki-api';
import type { WikiTreeMovePlan } from '../lib/wiki-tree-dnd';
import {
  buildInsertBeforeMovePlan,
  buildNestUnderMovePlan,
  parseWikiInsertBeforeId,
  parseWikiTreeDragId,
  parseWikiTreeDropId,
  validateWikiTreeInsertBefore,
  validateWikiTreeNestDrop,
  wikiTreeDnDRejectMessage,
} from '../lib/wiki-tree-dnd';
import { findWikiTreeNode } from '../utils/wiki-tree';
import WikiTreeNodeRow from './WikiTreeNode';
import { showNotice } from '../../../shared/components/notice';

type Props = {
  nodes: WikiTreeNodeDto[];
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  isExpanded: (pageId: string, depth: number) => boolean;
  onToggleExpand: (pageId: string) => void;
  onSelect: (pageId: string) => void;
  onCreateChild: (parentPageId: string | null) => void;
  onChangeParent?: (pageId: string) => void;
  onMove?: (pageId: string) => void;
  onWikiTreeMove?: (plan: WikiTreeMovePlan) => void | Promise<void>;
  onRejectMessage?: (message: string) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string, title: string) => void;
  /** NG-773-P4 — hover/focus intent prefetch for unloaded children. */
  onPrefetchIntent?: (pageId: string) => void;
};

function WikiTreeNodes({
  nodes,
  depth,
  selectedPageId,
  canEdit,
  canManage,
  isExpanded,
  onToggleExpand,
  onSelect,
  onCreateChild,
  onChangeParent,
  onMove,
  onDuplicate,
  onDelete,
  onPrefetchIntent,
  dndActive,
}: Omit<Props, 'onWikiTreeMove'> & { depth: number; dndActive: boolean }) {
  return (
    <>
      {nodes.map((node) => (
        <WikiTreeNodeRow
          key={node.id}
          node={node}
          depth={depth}
          selectedPageId={selectedPageId}
          canEdit={canEdit}
          canManage={canManage}
          isExpanded={isExpanded}
          onToggleExpand={onToggleExpand}
          onSelect={onSelect}
          onNewSubPage={onCreateChild}
          onChangeParent={onChangeParent}
          onMove={onMove}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onPrefetchIntent={onPrefetchIntent}
          dndActive={dndActive}
        />
      ))}
    </>
  );
}

export default function WikiTree({
  nodes,
  selectedPageId,
  canEdit,
  canManage,
  isExpanded,
  onToggleExpand,
  onSelect,
  onCreateChild,
  onChangeParent,
  onMove,
  onWikiTreeMove,
  onRejectMessage,
  onDuplicate,
  onDelete,
  onPrefetchIntent,
}: Props) {
  const [activeDragNode, setActiveDragNode] = useState<WikiTreeNodeDto | null>(null);
  const dndEnabled = canManage && !!onWikiTreeMove;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const draggedId = parseWikiTreeDragId(String(event.active.id));
    if (!draggedId) return;
    setActiveDragNode(findWikiTreeNode(nodes, draggedId));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragNode(null);
    if (!onWikiTreeMove || !event.over) return;

    const draggedId = parseWikiTreeDragId(String(event.active.id));
    if (!draggedId) return;

    const overId = String(event.over.id);
    const insertBeforeId = parseWikiInsertBeforeId(overId);
    const nestTargetId = parseWikiTreeDropId(overId);

    let plan: WikiTreeMovePlan | null = null;

    if (insertBeforeId) {
      const validation = validateWikiTreeInsertBefore({ draggedId, insertBeforeId, tree: nodes });
      if (!validation.ok) {
        const message = wikiTreeDnDRejectMessage(validation.reason);
        if (onRejectMessage) onRejectMessage(message);
        else showNotice({ variant: 'warning', message: message });
        return;
      }
      plan = buildInsertBeforeMovePlan(nodes, draggedId, insertBeforeId);
    } else if (nestTargetId) {
      const validation = validateWikiTreeNestDrop({
        draggedId,
        targetParentId: nestTargetId,
        tree: nodes,
        isExpanded,
      });
      if (!validation.ok) {
        const message = wikiTreeDnDRejectMessage(validation.reason);
        if (onRejectMessage) onRejectMessage(message);
        else showNotice({ variant: 'warning', message: message });
        return;
      }
      plan = buildNestUnderMovePlan(nodes, draggedId, nestTargetId);
    }

    if (plan) {
      void onWikiTreeMove(plan);
    }
  };

  const treeNodes = (
    <WikiTreeNodes
      nodes={nodes}
      depth={0}
      selectedPageId={selectedPageId}
      canEdit={canEdit}
      canManage={canManage}
      isExpanded={isExpanded}
      onToggleExpand={onToggleExpand}
      onSelect={onSelect}
      onCreateChild={onCreateChild}
      onChangeParent={onChangeParent}
      onMove={onMove}
      onDuplicate={onDuplicate}
      onDelete={onDelete}
      onPrefetchIntent={onPrefetchIntent}
      dndActive={!!activeDragNode}
    />
  );

  if (!dndEnabled) {
    return treeNodes;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {treeNodes}
      <DragOverlay dropAnimation={null}>
        {activeDragNode ? (
          <div className="wiki-tree-drag-overlay">{activeDragNode.title}</div>
        ) : null}
      </DragOverlay>
    </DndContext>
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
