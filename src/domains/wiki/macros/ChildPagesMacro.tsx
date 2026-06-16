import { useEffect, useState } from 'react';
import {
  AlignJustify,
  ChevronDown,
  ChevronRight,
  FileText,
  GalleryHorizontal,
  LayoutGrid,
} from 'lucide-react';
import type { WikiTreeNode } from '../api/wiki-api';
import MacroWrapper from './MacroWrapper';

type ViewMode = 'cards' | 'list' | 'gallery';

type Props = {
  children: WikiTreeNode[];
  initialView?: ViewMode;
  isEditing: boolean;
  onConfigure?: () => void;
  onViewChange?: (view: ViewMode) => void;
  onNavigate?: (pageId: string) => void;
};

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
  initialView = 'cards',
  isEditing,
  onConfigure,
  onViewChange,
  onNavigate,
}: Props) {
  const [view, setView] = useState<ViewMode>(initialView);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  if (children.length === 0 && !isEditing) return null;

  const handleViewChange = (nextView: ViewMode) => {
    setView(nextView);
    onViewChange?.(nextView);
  };

  const viewIcons = {
    list: <AlignJustify size={14} />,
    cards: <LayoutGrid size={14} />,
    gallery: <GalleryHorizontal size={14} />,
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
            <span className="wiki-macro-card-count">({children.length})</span>
          </button>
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
                  <button
                    key={p.id}
                    type="button"
                    className="wiki-macro-child-card"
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
                ))}
              </div>
            )}
            {children.length > 0 && view === 'list' && (
              <div className="wiki-macro-child-list">
                {children.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="wiki-macro-child-list-row"
                    onClick={() => onNavigate?.(p.id)}
                  >
                    <FileText size={16} />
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
                  <button
                    key={p.id}
                    type="button"
                    className="wiki-macro-child-gallery-card"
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
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </MacroWrapper>
  );
}
