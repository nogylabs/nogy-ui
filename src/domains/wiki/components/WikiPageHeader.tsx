import { useEffect, useState } from 'react';
import {
  MoreHorizontal,
  Paperclip,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import WikiBreadcrumbs from './WikiBreadcrumbs';
import type { WikiBreadcrumb } from '../utils/wiki-tree';
import { isWikiPageStarred, toggleWikiPageStarred } from '../hooks/useWikiPageStar';

type Props = {
  crumbs: WikiBreadcrumb[];
  mode: 'view' | 'edit';
  canEdit: boolean;
  canManage: boolean;
  attachmentsOpen: boolean;
  saving?: boolean;
  onNavigate: (pageId: string) => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onToggleAttachments: () => void;
  onDeletePage: () => void;
};

export default function WikiPageHeader({
  crumbs,
  mode,
  canEdit,
  canManage,
  attachmentsOpen,
  saving,
  onNavigate,
  onEdit,
  onSave,
  onCancel,
  onToggleAttachments,
  onDeletePage,
}: Props) {
  const pageId = crumbs[crumbs.length - 1]?.id ?? '';
  const [starred, setStarred] = useState(() => isWikiPageStarred(pageId));
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setStarred(isWikiPageStarred(pageId));
  }, [pageId]);

  return (
    <header className="wiki-page-header">
      <WikiBreadcrumbs crumbs={crumbs} onNavigate={onNavigate} />
      <div className="wiki-header-actions">
        {mode === 'view' ? (
          <>
            <button
              type="button"
              className={`wiki-btn-icon${starred ? ' is-starred' : ''}`}
              title={starred ? 'Unstar' : 'Star'}
              onClick={() => setStarred(toggleWikiPageStarred(pageId))}
            >
              <Star size={16} fill={starred ? '#fbbf24' : 'none'} />
            </button>
            <button
              type="button"
              className={`wiki-btn-icon${attachmentsOpen ? ' is-active' : ''}`}
              title="Attachments"
              onClick={onToggleAttachments}
            >
              <Paperclip size={16} />
            </button>
            {canManage && (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="wiki-btn-icon"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  <MoreHorizontal size={16} />
                </button>
                {menuOpen && (
                  <>
                    <div
                      className="wiki-dropdown-backdrop"
                      onClick={() => setMenuOpen(false)}
                    />
                    <div
                      className="wiki-dropdown"
                      style={{ position: 'absolute', right: 0, top: '100%', zIndex: 30 }}
                    >
                      <button
                        type="button"
                        className="wiki-dropdown-item is-danger"
                        onClick={() => {
                          setMenuOpen(false);
                          onDeletePage();
                        }}
                      >
                        <Trash2 size={16} />
                        Delete page
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
            {canEdit && (
              <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-primary" onClick={onEdit}>
                Edit page
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-ghost"
              onClick={onCancel}
              disabled={saving}
            >
              <X size={14} />
              Discard
            </button>
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              onClick={onSave}
              disabled={saving}
            >
              <Save size={14} />
              Save
            </button>
          </>
        )}
      </div>
    </header>
  );
}
