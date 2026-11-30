import { useEffect, useState, type ReactNode } from 'react';
import {
  Copy,
  FileDown,
  FilePlus,
  FolderInput,
  MoreHorizontal,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import WikiBreadcrumbs from './WikiBreadcrumbs';
import type { WikiBreadcrumb } from '../utils/wiki-tree';
import { isWikiPageStarred, toggleWikiPageStarred } from '../hooks/useWikiPageStar';
import { prefetchWikiEditorOnIntent } from '../prefetch/wiki-prefetch';

type Props = {
  crumbs: WikiBreadcrumb[];
  mode: 'view' | 'edit';
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
  attachmentsOpen?: boolean;
  saving?: boolean;
  /** NG-772-P2 — true when title or body changed since edit entry / last save. */
  hasUnsavedChanges?: boolean;
  exportingPdf?: boolean;
  pageTitle: string;
  /** Optional chrome control (e.g. Standard/Wide). Rendered before primary actions. */
  leadingActions?: ReactNode;
  titleEditing?: boolean;
  titleDraft?: string;
  onTitleDraftChange?: (value: string) => void;
  onStartTitleEdit?: () => void;
  onCommitTitleEdit?: () => void;
  onCancelTitleEdit?: () => void;
  commitTitleOnBlur?: boolean;
  onNavigate: (pageId: string) => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  /** NG-774-P3 — Close edit (keep draft) vs Discard (confirm). */
  onCloseEdit?: () => void;
  onDiscardDraft?: () => void;
  /** NG-774-P6 — Edit click checking lease / opening ownership UI. */
  editBusy?: boolean;
  draftStatusSlot?: ReactNode;
  publishLabel?: string;
  onToggleAttachments?: () => void;
  onDeletePage: () => void;
  onExportPdf?: () => void;
  onNewSubPage?: () => void;
  onChangeParent?: () => void;
  onMove?: () => void;
  onDuplicate?: () => void;
};

export default function WikiPageHeader({
  crumbs,
  mode,
  canView,
  canEdit,
  canManage,
  attachmentsOpen,
  saving,
  hasUnsavedChanges = true,
  exportingPdf = false,
  pageTitle,
  leadingActions,
  titleEditing = false,
  titleDraft = '',
  onTitleDraftChange,
  onStartTitleEdit,
  onCommitTitleEdit,
  onCancelTitleEdit,
  commitTitleOnBlur = true,
  onNavigate,
  onEdit,
  onSave,
  onCancel,
  onCloseEdit,
  onDiscardDraft,
  editBusy = false,
  draftStatusSlot,
  publishLabel = 'Publish',
  onToggleAttachments,
  onDeletePage,
  onExportPdf,
  onNewSubPage,
  onChangeParent,
  onMove,
  onDuplicate,
}: Props) {
  const pageId = crumbs[crumbs.length - 1]?.id ?? '';
  const [starred, setStarred] = useState(() => isWikiPageStarred(pageId));
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setStarred(isWikiPageStarred(pageId));
  }, [pageId]);

  const showPageTitleInCrumb = crumbs.length > 0;
  const showActionsMenu =
    canView &&
    (onExportPdf || (canEdit && (onNewSubPage || onChangeParent || onMove || onDuplicate || canManage)));

  return (
    <header className="wiki-page-header">
      <WikiBreadcrumbs
        crumbs={crumbs}
        onNavigate={onNavigate}
        pageTitle={showPageTitleInCrumb ? pageTitle : undefined}
        canEditTitle={canEdit && mode === 'view'}
        titleEditing={mode === 'edit' || titleEditing}
        titleDraft={titleDraft}
        onTitleDraftChange={onTitleDraftChange}
        onStartTitleEdit={onStartTitleEdit}
        onCommitTitleEdit={onCommitTitleEdit}
        onCancelTitleEdit={onCancelTitleEdit}
        commitTitleOnBlur={commitTitleOnBlur}
      />
      <div className="wiki-header-actions">
        {leadingActions}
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
            {showActionsMenu && (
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
                      {onExportPdf ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item"
                          disabled={exportingPdf}
                          onClick={() => {
                            if (exportingPdf) return;
                            setMenuOpen(false);
                            onExportPdf();
                          }}
                        >
                          <FileDown size={16} />
                          {exportingPdf ? 'Exporting…' : 'Export to PDF'}
                        </button>
                      ) : null}
                      {onExportPdf && (onNewSubPage || (onChangeParent && canManage) || (onMove && canManage) || onDuplicate || canManage) ? (
                        <div className="wiki-dropdown-divider" role="separator" />
                      ) : null}
                      {onNewSubPage ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onNewSubPage();
                          }}
                        >
                          <FilePlus size={16} />
                          New sub-page
                        </button>
                      ) : null}
                      {onChangeParent && canManage ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onChangeParent();
                          }}
                        >
                          <FolderInput size={16} />
                          Change parent
                        </button>
                      ) : null}
                      {onMove && canManage ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onMove();
                          }}
                        >
                          <FolderInput size={16} />
                          Move
                        </button>
                      ) : null}
                      {onDuplicate ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item"
                          onClick={() => {
                            setMenuOpen(false);
                            onDuplicate();
                          }}
                        >
                          <Copy size={16} />
                          Duplicate
                        </button>
                      ) : null}
                      {canManage ? (
                        <button
                          type="button"
                          className="wiki-dropdown-item is-danger"
                          onClick={() => {
                            setMenuOpen(false);
                            onDeletePage();
                          }}
                        >
                          <Trash2 size={16} />
                          Archive
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            )}
            {canEdit && (
              <button
                type="button"
                className="wiki-btn wiki-btn-sm wiki-btn-primary"
                onClick={onEdit}
                disabled={editBusy || saving}
                aria-busy={editBusy || undefined}
                title={editBusy ? 'Checking edit lock…' : undefined}
                onPointerDown={() => prefetchWikiEditorOnIntent({ canEdit: true, surface: 'desktop', intent: true })}
                onFocus={() => prefetchWikiEditorOnIntent({ canEdit: true, surface: 'desktop', intent: true })}
              >
                {editBusy ? 'Checking…' : 'Edit page'}
              </button>
            )}
          </>
        ) : (
          <>
            {draftStatusSlot}
            {!draftStatusSlot && !hasUnsavedChanges && (
              <span className="wiki-save-status" aria-live="polite">
                No changes
              </span>
            )}
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-ghost"
              onClick={onCloseEdit ?? onCancel}
              disabled={saving}
              title="Close editor and keep draft"
            >
              <X size={14} />
              Close
            </button>
            {onDiscardDraft ? (
              <button
                type="button"
                className="wiki-btn wiki-btn-sm wiki-btn-ghost"
                onClick={onDiscardDraft}
                disabled={saving}
                title="Discard unpublished draft"
              >
                Discard
              </button>
            ) : null}
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              onClick={onSave}
              disabled={saving || !hasUnsavedChanges}
              title={!hasUnsavedChanges ? 'No changes to publish' : undefined}
            >
              <Save size={14} />
              {saving ? 'Publishing…' : publishLabel}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
