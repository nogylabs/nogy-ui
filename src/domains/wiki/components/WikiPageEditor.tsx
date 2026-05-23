import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WikiPage } from '../api/wiki-api';
import { showToast } from '../../../shared/components/toast';
import WikiPageHeader from './WikiPageHeader';
import WikiPageMeta from './WikiPageMeta';
import WikiMarkdownView from './WikiMarkdownView';
import WikiEditor, { type WikiEditorHandle } from './WikiEditor';
import WikiEditorTabs, { type WikiEditorTab } from './WikiEditorTabs';
import WikiFormatToolbar from './WikiFormatToolbar';
import WikiInsertTableModal from './WikiInsertTableModal';
import WikiInsertLinkModal from './WikiInsertLinkModal';
import WikiTableContextBar from './WikiTableContextBar';
import WikiAttachmentPanel from './WikiAttachmentPanel';
import {
  isLargeWikiDocument,
  normalizeWikiMarkdown,
} from '../utils/normalize-wiki-markdown';
import type { WikiBreadcrumb } from '../utils/wiki-tree';

type Snapshot = {
  title: string;
  contentMarkdown: string;
};

type Props = {
  page: WikiPage;
  crumbs: WikiBreadcrumb[];
  canEdit: boolean;
  canManage: boolean;
  attachmentsOpen: boolean;
  onToggleAttachments: () => void;
  onNavigate: (pageId: string) => void;
  onSave: (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => Promise<void>;
  onDeletePage: () => void;
};

function buildSnapshot(page: WikiPage): Snapshot {
  return {
    title: page.title.trim(),
    contentMarkdown: normalizeWikiMarkdown(page.contentMarkdown),
  };
}

export default function WikiPageEditor({
  page,
  crumbs,
  canEdit,
  canManage,
  attachmentsOpen,
  onToggleAttachments,
  onNavigate,
  onSave,
  onDeletePage,
}: Props) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [editTab, setEditTab] = useState<WikiEditorTab>('editor');
  const [snapshot, setSnapshot] = useState<Snapshot>(() => buildSnapshot(page));
  const [title, setTitle] = useState(page.title);
  const [editMarkdown, setEditMarkdown] = useState(page.contentMarkdown);
  const [editorInitialMarkdown, setEditorInitialMarkdown] = useState(page.contentMarkdown);
  const [editSession, setEditSession] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [activeTableCell, setActiveTableCell] = useState<HTMLTableCellElement | null>(null);
  const editorHandleRef = useRef<WikiEditorHandle>(null);

  useEffect(() => {
    if (!activeTableCell) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveTableCell(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTableCell]);

  useEffect(() => {
    setSnapshot(buildSnapshot(page));
    setTitle(page.title);
    setEditMarkdown(page.contentMarkdown);
    setError(null);
    setVersionConflict(false);
    setMode('view');
    setEditTab('editor');
    setActiveTableCell(null);
  }, [page.id, page.title, page.contentMarkdown, page.versionNumber]);

  const currentSnapshot = useMemo((): Snapshot => {
    const content =
      mode === 'edit'
        ? normalizeWikiMarkdown(editMarkdown)
        : normalizeWikiMarkdown(page.contentMarkdown);
    return {
      title: title.trim(),
      contentMarkdown: content,
    };
  }, [mode, title, editMarkdown, page.contentMarkdown]);

  const viewMarkdown = normalizeWikiMarkdown(page.contentMarkdown);
  const largeDocWarning = isLargeWikiDocument(
    mode === 'edit' ? currentSnapshot.contentMarkdown : viewMarkdown
  );

  const handleEdit = () => {
    const seed = snapshot.contentMarkdown;
    setEditorInitialMarkdown(seed);
    setEditMarkdown(seed);
    setTitle(snapshot.title);
    setEditTab('editor');
    setEditSession((n) => n + 1);
    setActiveTableCell(null);
    setMode('edit');
  };

  const handleCancel = () => {
    setTitle(snapshot.title);
    setEditMarkdown(snapshot.contentMarkdown);
    setMode('view');
    setEditTab('editor');
    setActiveTableCell(null);
    setError(null);
    setVersionConflict(false);
  };

  const handleEditorChange = useCallback((md: string) => {
    setEditMarkdown(md);
  }, []);

  const handleTabChange = (tab: WikiEditorTab) => {
    if (tab === 'markdown' && editTab === 'editor') {
      const md = editorHandleRef.current?.getMarkdown() ?? editMarkdown;
      setEditMarkdown(md);
    }
    if (tab === 'editor' && editTab === 'markdown') {
      setEditorInitialMarkdown(editMarkdown);
      setEditSession((n) => n + 1);
    }
    setEditTab(tab);
    setActiveTableCell(null);
  };

  const handleSave = async () => {
    const rawMd =
      mode === 'edit' && editTab === 'editor'
        ? editorHandleRef.current?.getMarkdown() ?? editMarkdown
        : editMarkdown;
    const payload = {
      title: title.trim(),
      contentMarkdown: normalizeWikiMarkdown(rawMd),
      lastKnownVersionNumber: page.versionNumber,
    };
    setSaving(true);
    setError(null);
    setVersionConflict(false);
    try {
      await onSave(payload);
      setMode('view');
      setEditTab('editor');
      setActiveTableCell(null);
    } catch (e: unknown) {
      const err = e as { message?: string; code?: string };
      const msg = err?.message || 'Save failed';
      setError(msg);
      if (err?.code === 'VERSION_CONFLICT') {
        setVersionConflict(true);
        showToast({ variant: 'red', message: msg });
      }
    } finally {
      setSaving(false);
    }
  };

  const showAttachments = attachmentsOpen && mode === 'view' && canEdit;

  return (
    <>
      {versionConflict && (
        <div className="wiki-conflict-banner">
          <span>This page was modified by someone else.</span>
          <button type="button" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      )}
      {largeDocWarning && mode === 'edit' && (
        <div className="wiki-conflict-banner" style={{ background: '#fffaeb', borderColor: '#fec84b' }}>
          Large document — saving may be slow.
        </div>
      )}
      <WikiPageHeader
        crumbs={crumbs}
        mode={mode}
        canEdit={canEdit}
        canManage={canManage}
        attachmentsOpen={attachmentsOpen}
        saving={saving}
        onNavigate={onNavigate}
        onEdit={handleEdit}
        onSave={() => void handleSave()}
        onCancel={handleCancel}
        onToggleAttachments={onToggleAttachments}
        onDeletePage={onDeletePage}
      />
      {mode === 'edit' && (
        <>
          <WikiEditorTabs activeTab={editTab} onTabChange={handleTabChange} />
          {editTab === 'editor' && (
            <WikiFormatToolbar
              editorRef={editorHandleRef}
              onInsertTable={() => setTableModalOpen(true)}
              onInsertLink={() => setLinkModalOpen(true)}
            />
          )}
        </>
      )}
      {error && !versionConflict && (
        <div style={{ padding: '8px 16px', background: '#FEF3F2', color: '#B42318', fontSize: 13 }}>
          {error}
        </div>
      )}
      <div className="wiki-page-body">
        <div className="wiki-content-column">
          <div className="wiki-content-inner">
            {mode === 'view' ? (
              <>
                <h1 className="wiki-view-title">{page.title}</h1>
                <WikiPageMeta page={page} tags={[]} />
                <hr className="wiki-meta-divider" />
                <WikiMarkdownView markdown={viewMarkdown} />
              </>
            ) : (
              <>
                <input
                  className="wiki-edit-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Page title"
                />
                <hr className="wiki-meta-divider" />
                {editTab === 'editor' ? (
                  <div className="wiki-editor-mount">
                    <WikiEditor
                      key={`${page.id}-${editSession}`}
                      ref={editorHandleRef}
                      initialMarkdown={editorInitialMarkdown}
                      onMarkdownChange={handleEditorChange}
                      onTableCellClick={setActiveTableCell}
                    />
                  </div>
                ) : (
                  <textarea
                    className="wiki-markdown-source"
                    value={editMarkdown}
                    spellCheck={false}
                    onChange={(e) => setEditMarkdown(e.target.value)}
                  />
                )}
              </>
            )}
          </div>
        </div>
        {showAttachments && (
          <div className="wiki-attachments-rail">
            <WikiAttachmentPanel pageId={page.id} canEdit={canEdit} />
          </div>
        )}
      </div>

      {mode === 'edit' && editTab === 'editor' && activeTableCell && (
        <WikiTableContextBar
          cell={activeTableCell}
          editorRef={editorHandleRef}
          onClose={() => setActiveTableCell(null)}
        />
      )}

      <WikiInsertTableModal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        onInsert={(rows, cols) => {
          editorHandleRef.current?.focus();
          editorHandleRef.current?.exec('addTable', { rowCount: rows, columnCount: cols });
        }}
      />
      <WikiInsertLinkModal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        onInsert={(text, url) => {
          editorHandleRef.current?.focus();
          editorHandleRef.current?.exec('addLink', {
            linkUrl: url,
            linkText: text,
          });
        }}
      />
    </>
  );
}
