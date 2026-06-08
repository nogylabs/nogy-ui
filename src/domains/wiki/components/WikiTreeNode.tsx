import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus,
  FileText,
  MoreHorizontal,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import type { WikiTreeNode as WikiTreeNodeType } from '../api/wiki-api';
import { isWikiPageStarred } from '../hooks/useWikiPageStar';

type Props = {
  node: WikiTreeNodeType;
  depth: number;
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  onSelect: (pageId: string) => void;
  onNewSubPage: (parentId: string) => void;
  onDuplicate: (pageId: string) => void;
  onDelete: (pageId: string, title: string) => void;
};

export default function WikiTreeNode({
  node,
  depth,
  selectedPageId,
  canEdit,
  canManage,
  onSelect,
  onNewSubPage,
  onDuplicate,
  onDelete,
}: Props) {
  const [open, setOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [starred, setStarred] = useState(() => isWikiPageStarred(node.id));
  const menuRef = useRef<HTMLDivElement>(null);
  const hasChildren = node.children.length > 0;
  const selected = selectedPageId === node.id;
  const padLeft = 8 + depth * 14;

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  return (
    <div>
      <div
        className={`wiki-tree-row${selected ? ' is-selected' : ''}`}
        style={{ paddingLeft: padLeft, paddingRight: 6 }}
        onClick={() => onSelect(node.id)}
      >
        <button
          type="button"
          className={`wiki-tree-chevron${hasChildren ? '' : ' is-hidden'}`}
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
        >
          {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        </button>
        <FileText size={14} style={{ flexShrink: 0, opacity: 0.5 }} />
        <button type="button" className="wiki-tree-label" onClick={() => onSelect(node.id)}>
          {node.title}
        </button>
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
      {open &&
        node.children.map((child) => (
          <WikiTreeNode
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedPageId={selectedPageId}
            canEdit={canEdit}
            canManage={canManage}
            onSelect={onSelect}
            onNewSubPage={onNewSubPage}
            onDuplicate={onDuplicate}
            onDelete={onDelete}
          />
        ))}
    </div>
  );
}
