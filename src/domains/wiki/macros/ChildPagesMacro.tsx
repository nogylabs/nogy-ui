import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlignJustify,
  ChevronDown,
  ChevronRight,
  FileText,
  GalleryHorizontal,
  LayoutGrid,
} from 'lucide-react';
import { branchItemToTreeNode, fetchWikiBranch, type WikiTreeNode } from '../api/wiki-api';
import MacroWrapper from './MacroWrapper';
import { useResolvedWorkspaceRoute } from '../../../shared/routing/workspace-route';

type ViewMode = 'cards' | 'list' | 'gallery';

type Props = {
  children: WikiTreeNode[];
  /** Levels below the current page to show (1 = direct children only). */
  depth?: number;
  initialView?: ViewMode;
  isEditing: boolean;
  onConfigure?: () => void;
  onViewChange?: (view: ViewMode) => void;
  onNavigate?: (pageId: string) => void;
};

type FlatPage = { node: WikiTreeNode; level: number };

export function parseChildPagesDepth(raw: string | undefined): number {
  const n = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(n)) return 2;
  return Math.min(3, Math.max(1, n));
}

type ChildrenOf = (node: WikiTreeNode) => WikiTreeNode[];

/** Pre-order descendants of `nodes` down to `maxLevel` (level 1 = the nodes themselves). */
function flattenDescendants(
  nodes: WikiTreeNode[],
  maxLevel: number,
  childrenOf: ChildrenOf,
  level = 1
): FlatPage[] {
  if (level > maxLevel) return [];
  return nodes.flatMap((node) => [
    { node, level },
    ...flattenDescendants(childrenOf(node), maxLevel, childrenOf, level + 1),
  ]);
}

/** Navigation tree branches load lazily; fetch the missing ones down to `depth`. */
function useDescendantBranches(roots: WikiTreeNode[], depth: number): ChildrenOf {
  const params = useParams<{ workspaceId?: string }>();
  const resolved = useResolvedWorkspaceRoute();
  // Macro hosts inside Toast render in a separate React root without router context.
  const workspaceId =
    resolved?.workspaceId ?? params.workspaceId ?? /\/workspaces\/([^/]+)\/wiki/.exec(window.location.pathname)?.[1];
  const [loaded, setLoaded] = useState<Record<string, WikiTreeNode[]>>({});
  const requestedRef = useRef(new Set<string>());

  const childrenOf = useCallback<ChildrenOf>(
    (node) => (node.children?.length ? node.children : loaded[node.id] ?? []),
    [loaded]
  );

  useEffect(() => {
    if (!workspaceId || depth < 2) return;
    const pending: string[] = [];
    const walk = (nodes: WikiTreeNode[], level: number) => {
      if (level >= depth) return;
      for (const node of nodes) {
        const kids = childrenOf(node);
        if (kids.length) walk(kids, level + 1);
        else if (node.hasChildren && !requestedRef.current.has(node.id)) pending.push(node.id);
      }
    };
    walk(roots, 1);
    if (pending.length === 0) return;
    pending.forEach((id) => requestedRef.current.add(id));
    void Promise.all(
      pending.map((parentId) =>
        fetchWikiBranch(workspaceId, { parentId, limit: 100 })
          .then((res) => [parentId, res.items.map(branchItemToTreeNode)] as const)
          .catch(() => [parentId, []] as const)
      )
    ).then((entries) => {
      setLoaded((prev) => {
        const next = { ...prev };
        for (const [id, kids] of entries) next[id] = [...kids];
        return next;
      });
    });
  }, [roots, depth, workspaceId, childrenOf]);

  return childrenOf;
}

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ChildPagesMacro({
  children,
  depth = 2,
  initialView = 'cards',
  isEditing,
  onConfigure,
  onViewChange,
  onNavigate,
}: Props) {
  const [view, setView] = useState<ViewMode>(initialView);
  const [collapsed, setCollapsed] = useState(false);
  const childrenOf = useDescendantBranches(children, depth);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  if (children.length === 0 && !isEditing) return null;

  const allPages = flattenDescendants(children, depth, childrenOf);

  const handleViewChange = (nextView: ViewMode) => {
    setView(nextView);
    onViewChange?.(nextView);
  };

  const viewIcons = {
    list: <AlignJustify size={14} />,
    cards: <LayoutGrid size={14} />,
    gallery: <GalleryHorizontal size={14} />,
  };

  const renderSubPages = (node: WikiTreeNode) => {
    const subPages = flattenDescendants(childrenOf(node), depth - 1, childrenOf);
    if (subPages.length === 0) return null;
    return (
      <ul className="wiki-macro-child-subpages">
        {subPages.map(({ node: sub, level }) => (
          <li key={sub.id} style={{ paddingLeft: `${(level - 1) * 14}px` }}>
            <button
              type="button"
              className="wiki-macro-child-subpage"
              onClick={() => onNavigate?.(sub.id)}
            >
              <FileText size={12} />
              <span>{sub.title}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <MacroWrapper isEditing={isEditing} onConfigure={onConfigure}>
      <div className="wiki-macro-card-shell">
        <div className="wiki-macro-card-header">
          <button
            type="button"
            className="wiki-macro-card-toggle"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
            Child Pages
            <span className="wiki-macro-card-count">({allPages.length})</span>
          </button>
          {isEditing ? (
            <div className="wiki-macro-view-switcher">
              {(['list', 'cards', 'gallery'] as ViewMode[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  title={v}
                  className={`wiki-macro-view-btn${view === v ? ' is-active' : ''}`}
                  onClick={() => handleViewChange(v)}
                >
                  {viewIcons[v]}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {!collapsed && (
          <div className="wiki-macro-card-body">
            {children.length === 0 && (
              <div className="wiki-macro-empty-state">
                <FileText size={18} />
                <div>
                  <p className="wiki-macro-empty-title">No child pages yet</p>
                  <p className="wiki-macro-empty-copy">
                    This macro will list child pages once they are added under this page.
                  </p>
                </div>
              </div>
            )}
            {children.length > 0 && view === 'cards' && (
              <div className="wiki-macro-child-cards">
                {children.map((p) => (
                  <div key={p.id} className="wiki-macro-child-card">
                    <button
                      type="button"
                      className="wiki-macro-child-card-main"
                      onClick={() => onNavigate?.(p.id)}
                    >
                      <div className="wiki-macro-child-card-title">
                        <FileText size={16} />
                        <span>{p.title}</span>
                      </div>
                      <p className="wiki-macro-child-card-meta">
                        Updated {formatRelative(p.updatedAt)}
                      </p>
                    </button>
                    {renderSubPages(p)}
                  </div>
                ))}
              </div>
            )}
            {children.length > 0 && view === 'list' && (
              <div className="wiki-macro-child-list">
                {allPages.map(({ node: p, level }) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`wiki-macro-child-list-row${level > 1 ? ' is-nested' : ''}`}
                    style={{ paddingLeft: `${4 + (level - 1) * 24}px` }}
                    onClick={() => onNavigate?.(p.id)}
                  >
                    <FileText size={level > 1 ? 14 : 16} />
                    <span className="wiki-macro-child-list-title">{p.title}</span>
                    <span className="wiki-macro-child-list-date">
                      {formatRelative(p.updatedAt)}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {children.length > 0 && view === 'gallery' && (
              <div className="wiki-macro-child-gallery">
                {children.map((p) => (
                  <div key={p.id} className="wiki-macro-child-gallery-card">
                    <button
                      type="button"
                      className="wiki-macro-child-gallery-main"
                      onClick={() => onNavigate?.(p.id)}
                    >
                      <div className="wiki-macro-child-gallery-thumb">
                        <FileText size={40} />
                      </div>
                      <div className="wiki-macro-child-gallery-meta">
                        <p className="wiki-macro-child-gallery-title">{p.title}</p>
                        <p className="wiki-macro-child-gallery-date">
                          {formatRelative(p.updatedAt)}
                        </p>
                      </div>
                    </button>
                    {renderSubPages(p)}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </MacroWrapper>
  );
}
