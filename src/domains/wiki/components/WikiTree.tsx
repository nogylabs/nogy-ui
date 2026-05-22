import { useState } from 'react';
import { ChevronDown, ChevronRight, FilePlus, Trash2 } from 'lucide-react';
import type { WikiTreeNode } from '../api/wiki-api';

type Props = {
  nodes: WikiTreeNode[];
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  onSelect: (pageId: string) => void;
  onCreateChild: (parentPageId: string | null) => void;
  onDelete: (pageId: string) => void;
};

function TreeBranch({
  node,
  depth,
  selectedPageId,
  canEdit,
  canManage,
  onSelect,
  onCreateChild,
  onDelete,
}: {
  node: WikiTreeNode;
  depth: number;
  selectedPageId?: string;
  canEdit: boolean;
  canManage: boolean;
  onSelect: (pageId: string) => void;
  onCreateChild: (parentPageId: string | null) => void;
  onDelete: (pageId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children.length > 0;
  const active = selectedPageId === node.id;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 8px',
          paddingLeft: 8 + depth * 12,
          borderRadius: 6,
          background: active ? '#EEF4FF' : 'transparent',
          cursor: 'pointer',
        }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', display: 'flex' }}
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          {hasChildren ? (
            open ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : (
            <span style={{ width: 14 }} />
          )}
        </button>
        <button
          type="button"
          onClick={() => onSelect(node.id)}
          style={{
            flex: 1,
            border: 'none',
            background: 'transparent',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: 13,
            fontWeight: active ? 600 : 400,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {node.title}
        </button>
        {canEdit && (
          <button
            type="button"
            title="Add child page"
            onClick={(e) => {
              e.stopPropagation();
              onCreateChild(node.id);
            }}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 2 }}
          >
            <FilePlus size={14} />
          </button>
        )}
        {canManage && (
          <button
            type="button"
            title="Delete page"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(node.id);
            }}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 2, color: '#B42318' }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
      {open &&
        node.children.map((child) => (
          <TreeBranch
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedPageId={selectedPageId}
            canEdit={canEdit}
            canManage={canManage}
            onSelect={onSelect}
            onCreateChild={onCreateChild}
            onDelete={onDelete}
          />
        ))}
    </div>
  );
}

export default function WikiTree({
  nodes,
  selectedPageId,
  canEdit,
  canManage,
  onSelect,
  onCreateChild,
  onDelete,
}: Props) {
  return (
    <div style={{ padding: '8px 4px', minWidth: 220 }}>
      {canEdit && (
        <button
          type="button"
          onClick={() => onCreateChild(null)}
          style={{
            width: '100%',
            marginBottom: 8,
            padding: '6px 10px',
            fontSize: 13,
            border: '1px dashed #98A2B3',
            borderRadius: 6,
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          + New page
        </button>
      )}
      {nodes.length === 0 ? (
        <p style={{ fontSize: 13, color: '#667085', padding: '8px 12px' }}>No pages yet.</p>
      ) : (
        nodes.map((node) => (
          <TreeBranch
            key={node.id}
            node={node}
            depth={0}
            selectedPageId={selectedPageId}
            canEdit={canEdit}
            canManage={canManage}
            onSelect={onSelect}
            onCreateChild={onCreateChild}
            onDelete={onDelete}
          />
        ))
      )}
    </div>
  );
}
