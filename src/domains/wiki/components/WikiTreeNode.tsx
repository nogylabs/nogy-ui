import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { wikiPagePath } from '../utils/wiki-page-path';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus,
  FileText,
  FolderInput,
  MoreHorizontal,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import type { WikiTreeNode as WikiTreeNodeType } from '../api/wiki-api';
import { wikiTreeDragId, wikiTreeDropId } from '../lib/wiki-tree-dnd';
import { isWikiPageStarred } from '../hooks/useWikiPageStar';
import { isWikiHomeNode } from '../utils/wiki-tree';
import WikiTreeInsertLine from './WikiTreeInsertLine';

type Props = {
  node: WikiTreeNodeType;
  depth: number;
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  isExpanded: (pageId: string, depth: number) => boolean;
  onToggleExpand: (pageId: string) => void;
  onSelect: () => void;
  onNewSubPage: (parentId: string) => void;
  onChangeParent?: (pageId: string) => void;
  onMove?: (pageId: string) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string, title: string) => void;
  onPrefetchIntent?: (pageId: string) => void;
  dndActive: boolean;
};

export default function WikiTreeNode({
  node,
  depth,
  selectedPageId,
  canEdit,
  canManage,
  isExpanded,
  onToggleExpand,
  onSelect,
  onNewSubPage,
  onChangeParent,
  onMove,
  onDuplicate,
  onDelete,
  onPrefetchIntent,
  dndActive,
}: Props) {
  const open = isExpanded(node.id, depth);
  const { workspaceId } = useWorkspaceRouteIds();
  const [menuOpen, setMenuOpen] = useState(false);
  const [starred, setStarred] = useState(() => isWikiPageStarred(node.id));
  const menuRef = useRef<HTMLDivElement>(null);
  const hasChildren =
    typeof node.hasChildren === 'boolean' ? node.hasChildren : node.children.length > 0;
  const selected = selectedPageId === node.id;
  const padLeft = 4 + depth * 14;
  const canDrag = canManage && !isWikiHomeNode(node);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: wikiTreeDragId(node.id),
    disabled: !canDrag,
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: wikiTreeDropId(node.id),
    disabled: !canManage,
  });

  const rowRef = useRef<HTMLDivElement | null>(null);
  const setRowRef = useCallback(
    (el: HTMLDivElement | null) => {
      rowRef.current = el;
      setDragRef(el);
      setDropRef(el);
    },
    [setDragRef, setDropRef]
  );

  useEffect(() => {
    const row = rowRef.current;
    if (!selected || !row) return;
    const scroller = row.closest('.wiki-sidebar-tree');
    if (!(scroller instanceof HTMLElement)) return;
    const rowRect = row.getBoundingClientRect();
    const box = scroller.getBoundingClientRect();
    if (rowRect.top >= box.top && rowRect.bottom <= box.bottom) return;
    scroller.scrollTop += rowRect.top - box.top - (box.height - rowRect.height) / 2;
  }, [selected]);

  const rowStyle = {
    paddingLeft: padLeft,
    paddingRight: 4,
    opacity: isDragging ? 0.45 : undefined,
  };

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  const dragProps = canDrag ? { ...listeners, ...attributes } : {};

  return (
    <div className="wiki-tree-node-block">
      <WikiTreeInsertLine pageId={node.id} depth={depth} enabled={canManage} active={dndActive} />
      <div
        ref={setRowRef}
        className={`wiki-tree-row${selected ? ' is-selected' : ''}${isOver && canManage ? ' is-drop-target' : ''}${isDragging ? ' is-dragging' : ''}${canDrag ? ' is-draggable' : ''}${menuOpen ? ' is-menu-open' : ''}`}
        aria-current={selected ? 'page' : undefined}
        style={rowStyle}
        onPointerEnter={() => {
          if (hasChildren && !node.childrenLoaded) onPrefetchIntent?.(node.id);
        }}
        onFocus={() => {
          if (hasChildren && !node.childrenLoaded) onPrefetchIntent?.(node.id);
        }}
        {...dragProps}
      >
        <button
          type="button"
          className={`wiki-tree-chevron${hasChildren ? '' : ' is-hidden'}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(node.id);
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        </button>
        <FileText size={14} style={{ flexShrink: 0, opacity: 0.5 }} />
        <Link
          to={wikiPagePath(workspaceId!, node.id, node.canonicalPath)}
          className="wiki-tree-label"
          title={node.title}
          onClick={(e) => {
            e.stopPropagation();
            if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) onSelect();
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {node.title}
        </Link>
        {starred && <Star size={12} fill="#fbbf24" color="#fbbf24" style={{ flexShrink: 0 }} />}
        {canEdit && (
          <div className="wiki-tree-actions">
            <button
              type="button"
              className="wiki-tree-action-btn"
              title="Add sub-page"
              onClick={(e) => {
                e.stopPropagation();
                onNewSubPage(node.id);
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Plus size={12} />
            </button>
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="wiki-tree-action-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen((v) => !v);
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <MoreHorizontal size={12} />
              </button>
              {menuOpen && (
                <div className="wiki-dropdown" style={{ right: 0, top: '100%' }}>
                  <button
                    type="button"
                    className="wiki-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onNewSubPage(node.id);
                    }}
                  >
                    <FilePlus size={16} />
                    New sub-page
                  </button>
                  {onChangeParent && canManage && !isWikiHomeNode(node) ? (
                    <button
                      type="button"
                      className="wiki-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onChangeParent(node.id);
                      }}
                    >
                      <FolderInput size={16} />
                      Change parent
                    </button>
                  ) : null}
                  {onMove && canManage && !isWikiHomeNode(node) ? (
                    <button
                      type="button"
                      className="wiki-dropdown-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onMove(node.id);
                      }}
                    >
                      <FolderInput size={16} />
                      Move
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="wiki-dropdown-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onDuplicate(node.id);
                    }}
                  >
                    <Copy size={16} />
                    Duplicate
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      className="wiki-dropdown-item is-danger"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(node.id, node.title);
                      }}
                    >
                      <Trash2 size={16} />
                      Archive
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {open && (
        <>
          {node.childrenState === 'loading' && node.children.length === 0 ? (
            <div className="wiki-tree-row" style={{ paddingLeft: padLeft + 20, opacity: 0.6 }}>
              Loading…
            </div>
          ) : null}
          {node.childrenState === 'error' && node.children.length === 0 ? (
            <div className="wiki-tree-row" style={{ paddingLeft: padLeft + 20 }}>
              <button type="button" className="wiki-tree-label" onClick={() => onToggleExpand(node.id)}>
                Retry
              </button>
            </div>
          ) : null}
          {node.children.map((child) => (
            <WikiTreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedPageId={selectedPageId}
              canEdit={canEdit}
              canManage={canManage}
              isExpanded={isExpanded}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
              onNewSubPage={onNewSubPage}
              onChangeParent={onChangeParent}
              onMove={onMove}
              onDuplicate={onDuplicate}
              onDelete={onDelete}
              onPrefetchIntent={onPrefetchIntent}
              dndActive={dndActive}
            />
          ))}
        </>
      )}
    </div>
  );
}
