import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { WikiPage } from '../api/wiki-api';
import { showToast } from '../../../shared/components/toast';
import ArchivedElementBanner from '../../../shared/components/ArchivedElementBanner';
import WikiPageHeader from './WikiPageHeader';
import WikiPageMeta from './WikiPageMeta';
import WikiMarkdownView from './WikiMarkdownView';
import WikiEditor, { type WikiEditorHandle } from './WikiEditor';
import WikiEditorTabs, { type WikiEditorTab } from './WikiEditorTabs';
import WikiFormatToolbar from './WikiFormatToolbar';
import WikiInsertTableModal from './WikiInsertTableModal';
import WikiInsertLinkModal from './WikiInsertLinkModal';
import WikiInsertImageModal from './WikiInsertImageModal';
import WikiInsertMermaidModal from './WikiInsertMermaidModal';
import WikiTableContextBar from './WikiTableContextBar';
import { useWikiSlashCommands } from './WikiSlashCommandHost';
import WikiImageOverlay from './WikiImageOverlay';
import WikiImageCropModal from './WikiImageCropModal';
import WikiImageLightbox from './WikiImageLightbox';
import WikiAttachmentPanel from './WikiAttachmentPanel';
import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import {
  getWikiImagePersistSrc,
  parseWikiImageCropFromElement,
} from '../utils/wiki-editor-image-hydrate';
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';
import { isAllowedExternalImageSrc } from '../utils/wiki-image-markdown';
import '../styles/wiki-image-editor.css';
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
  viewSidebarExtra?: ReactNode;
  onToggleAttachments: () => void;
  onNavigate: (pageId: string) => void;
  onSave: (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => Promise<void>;
  onDeletePage: () => void;
  onNewSubPage?: (parentId: string) => void;
  onDuplicate?: (pageId: string) => void;
  onRelationshipCreated?: () => void;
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
  viewSidebarExtra,
  onToggleAttachments,
  onNavigate,
  onSave,
  onDeletePage,
  onNewSubPage,
  onDuplicate,
  onRelationshipCreated,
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
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [mermaidModalOpen, setMermaidModalOpen] = useState(false);
  const [activeTableCell, setActiveTableCell] = useState<HTMLTableCellElement | null>(null);
  const [activeImage, setActiveImage] = useState<HTMLImageElement | null>(null);
  const [cropTarget, setCropTarget] = useState<HTMLImageElement | null>(null);
  const [cropModalSrc, setCropModalSrc] = useState<string | null>(null);
  const cropModalBlobRef = useRef<string | null>(null);
  const cropAttachmentIdRef = useRef<string | null>(null);
  const [cropInitialRect, setCropInitialRect] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState(false);
  const lightboxBlobRef = useRef<string | null>(null);
  const editorHandleRef = useRef<WikiEditorHandle>(null);
  const markdownTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editorMountRef = useRef<HTMLDivElement>(null);

  const {
    picker: slashPicker,
    onEditorKeyDown: onSlashKeyDown,
    onEditorKeyUp: onSlashKeyUp,
  } = useWikiSlashCommands({
    wikiPageId: page.id,
    editorRef: editorHandleRef,
    onOpenImageModal: () => setImageModalOpen(true),
    onOpenMermaidModal: () => setMermaidModalOpen(true),
    onRelationshipCreated,
  });

  useEffect(() => {
    if (mode !== 'edit' || editTab !== 'editor') return;
    const root = editorMountRef.current;
    if (!root) return;
    const onKeyDown = (e: KeyboardEvent) => onSlashKeyDown(e, root);
    const onKeyUp = (e: KeyboardEvent) => onSlashKeyUp(e, root);
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('keyup', onKeyUp);
    return () => {
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, editTab, onSlashKeyDown, onSlashKeyUp]);

  useEffect(() => {
    if (!activeTableCell && !activeImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTableCell(null);
        setActiveImage(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTableCell, activeImage]);

  useEffect(() => {
    return () => {
      if (lightboxBlobRef.current) {
        URL.revokeObjectURL(lightboxBlobRef.current);
        lightboxBlobRef.current = null;
      }
      if (cropModalBlobRef.current) {
        URL.revokeObjectURL(cropModalBlobRef.current);
        cropModalBlobRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setSnapshot(buildSnapshot(page));
    setTitle(page.title);
    setEditMarkdown(page.contentMarkdown);
    setError(null);
    setVersionConflict(false);
    setMode('view');
    setEditTab('editor');
    setActiveTableCell(null);
    setActiveImage(null);
    setCropTarget(null);
    setCropModalSrc(null);
    setLightboxSrc(null);
    setRenamingTitle(false);
  }, [page.id, page.title, page.contentMarkdown, page.versionNumber]);

  useEffect(() => {
    const el = markdownTextareaRef.current;
    if (!el || editTab !== 'markdown' || mode !== 'edit') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 384)}px`;
  }, [editMarkdown, editTab, mode]);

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
    const seed = normalizeWikiMarkdown(snapshot.contentMarkdown);
    setEditorInitialMarkdown(seed);
    setEditMarkdown(seed);
    setTitle(snapshot.title);
    setEditTab('editor');
    setEditSession((n) => n + 1);
    setActiveTableCell(null);
    setActiveImage(null);
    setMode('edit');
  };

  const handleCancel = () => {
    setTitle(snapshot.title);
    setEditMarkdown(snapshot.contentMarkdown);
    setMode('view');
    setEditTab('editor');
    setActiveTableCell(null);
    setActiveImage(null);
    setError(null);
    setVersionConflict(false);
  };

  const handleEditorChange = useCallback((md: string) => {
    setEditMarkdown(md);
  }, []);

  const handleTabChange = (tab: WikiEditorTab) => {
    void (async () => {
      if (tab === 'markdown' && editTab === 'editor') {
        const md = (await editorHandleRef.current?.flushMarkdownForTab()) ?? editMarkdown;
        setEditMarkdown(md);
      }
      if (tab === 'editor' && editTab === 'markdown') {
        const normalized = normalizeWikiMarkdown(editMarkdown);
        setEditMarkdown(normalized);
        setEditorInitialMarkdown(normalized);
        setEditSession((n) => n + 1);
      }
      setEditTab(tab);
      setActiveTableCell(null);
      setActiveImage(null);
    })();
  };

  const handleSave = async () => {
    const rawMd =
      mode === 'edit' && editTab === 'editor'
        ? (await editorHandleRef.current?.flushMarkdownForTab()) ?? editMarkdown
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
      setActiveImage(null);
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

  const handleStartTitleEdit = () => {
    setTitle(page.title);
    setRenamingTitle(true);
  };

  const handleCancelTitleEdit = () => {
    setTitle(page.title);
    setRenamingTitle(false);
  };

  const handleCommitTitleEdit = () => {
    if (mode === 'edit') return;
    const next = title.trim();
    setRenamingTitle(false);
    if (!next || next === page.title.trim()) {
      setTitle(page.title);
      return;
    }
    void (async () => {
      setSaving(true);
      setError(null);
      try {
        await onSave({
          title: next,
          contentMarkdown: normalizeWikiMarkdown(page.contentMarkdown),
          lastKnownVersionNumber: page.versionNumber,
        });
      } catch (e: unknown) {
        setTitle(page.title);
        setError((e as Error)?.message || 'Rename failed');
      } finally {
        setSaving(false);
      }
    })();
  };

  const headerTitle = mode === 'edit' ? title : renamingTitle ? title : page.title;
  const titleEditingInCrumb = mode === 'edit' || renamingTitle;

  const showAttachments = attachmentsOpen && mode === 'view' && canEdit;
  const showSidebar = mode === 'view' && (Boolean(viewSidebarExtra) || showAttachments);

  const isArchived = Boolean(page.archivedAt);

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
      {isArchived && page.workspaceId ? (
        <div style={{ padding: '0 16px' }}>
          <ArchivedElementBanner workspaceId={page.workspaceId} elementLabel={page.title} />
        </div>
      ) : null}
      <WikiPageHeader
        crumbs={crumbs}
        mode={mode}
        canEdit={canEdit}
        canManage={canManage}
        attachmentsOpen={attachmentsOpen}
        saving={saving}
        pageTitle={headerTitle}
        titleEditing={titleEditingInCrumb}
        titleDraft={title}
        onTitleDraftChange={setTitle}
        onStartTitleEdit={handleStartTitleEdit}
        onCommitTitleEdit={handleCommitTitleEdit}
        onCancelTitleEdit={handleCancelTitleEdit}
        commitTitleOnBlur={mode === 'view'}
        onNavigate={onNavigate}
        onEdit={handleEdit}
        onSave={() => void handleSave()}
        onCancel={handleCancel}
        onToggleAttachments={onToggleAttachments}
        onDeletePage={onDeletePage}
        onNewSubPage={onNewSubPage ? () => onNewSubPage(page.id) : undefined}
        onDuplicate={onDuplicate ? () => onDuplicate(page.id) : undefined}
      />
      {mode === 'edit' && (
        <>
          <WikiEditorTabs activeTab={editTab} onTabChange={handleTabChange} />
          {editTab === 'editor' && (
            <WikiFormatToolbar
              editorRef={editorHandleRef}
              onInsertTable={() => setTableModalOpen(true)}
              onInsertLink={() => setLinkModalOpen(true)}
              onInsertImage={() => setImageModalOpen(true)}
              onInsertMermaid={() => setMermaidModalOpen(true)}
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
                <WikiPageMeta page={page} tags={[]} />
                <hr className="wiki-meta-divider" />
                <WikiMarkdownView
                  markdown={viewMarkdown}
                  onImageClick={(src) => {
                    void (async () => {
                      const attachmentId = parseWikiAttachmentIdFromSrc(src);
                      if (attachmentId) {
                        try {
                          const blob = await fetchWikiAttachmentBlob(attachmentId, 'original');
                          if (lightboxBlobRef.current) URL.revokeObjectURL(lightboxBlobRef.current);
                          lightboxBlobRef.current = URL.createObjectURL(blob);
                          setLightboxSrc(lightboxBlobRef.current);
                          return;
                        } catch {
                          /* fall through */
                        }
                      }
                      setLightboxSrc(src);
                    })();
                  }}
                />
              </>
            ) : (
              <>
                {editTab === 'editor' ? (
                  <div className="wiki-editor-mount" ref={editorMountRef}>
                    <WikiEditor
                      key={`${page.id}-${editSession}`}
                      ref={editorHandleRef}
                      initialMarkdown={editorInitialMarkdown}
                      onMarkdownChange={handleEditorChange}
                      onTableCellClick={setActiveTableCell}
                      onImageClick={setActiveImage}
                    />
                  </div>
                ) : (
                  <div className="wiki-markdown-mount">
                    <textarea
                      ref={markdownTextareaRef}
                      className="wiki-markdown-source"
                      value={editMarkdown}
                      spellCheck={false}
                      onChange={(e) => setEditMarkdown(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {showSidebar && (
          <div className="wiki-attachments-rail">
            {viewSidebarExtra}
            {showAttachments ? <WikiAttachmentPanel pageId={page.id} canEdit={canEdit} /> : null}
          </div>
        )}
      </div>

      {mode === 'edit' && editTab === 'editor' && activeTableCell && !activeImage && (
        <WikiTableContextBar
          cell={activeTableCell}
          editorRef={editorHandleRef}
          onClose={() => setActiveTableCell(null)}
        />
      )}

      {mode === 'edit' && editTab === 'editor' && activeImage && (
        <WikiImageOverlay
          image={activeImage}
          editorRef={editorHandleRef}
          onClose={() => setActiveImage(null)}
          onLightbox={(src) => {
            if (lightboxBlobRef.current) URL.revokeObjectURL(lightboxBlobRef.current);
            if (src.startsWith('blob:')) {
              lightboxBlobRef.current = src;
            } else {
              lightboxBlobRef.current = null;
            }
            setLightboxSrc(src);
          }}
          onCrop={(img) => {
            void (async () => {
              const persistSrc = getWikiImagePersistSrc(img);
              const attachmentId = parseWikiAttachmentIdFromSrc(persistSrc);
              const externalSrc =
                !attachmentId && isAllowedExternalImageSrc(persistSrc) ? persistSrc : null;
              if (!attachmentId && !externalSrc) {
                showToast({ variant: 'red', message: 'Crop is not supported for this image URL' });
                return;
              }
              cropAttachmentIdRef.current = attachmentId;
              const existing = parseWikiImageCropFromElement(img);
              setCropInitialRect(
                existing
                  ? { x: existing.x, y: existing.y, w: existing.width, h: existing.height }
                  : null
              );
              setCropTarget(img);
              setActiveImage(null);
              if (externalSrc) {
                setCropModalSrc(img.src.startsWith('blob:') ? externalSrc : img.src || externalSrc);
                return;
              }
              try {
                const blob = await fetchWikiAttachmentBlob(attachmentId!, 'original');
                if (cropModalBlobRef.current) {
                  URL.revokeObjectURL(cropModalBlobRef.current);
                }
                cropModalBlobRef.current = URL.createObjectURL(blob);
                setCropModalSrc(cropModalBlobRef.current);
              } catch {
                showToast({ variant: 'red', message: 'Could not load image for crop' });
                setCropTarget(null);
                cropAttachmentIdRef.current = null;
              }
            })();
          }}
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
      <WikiInsertImageModal
        open={imageModalOpen}
        pageId={page.id}
        onClose={() => setImageModalOpen(false)}
        onInsert={({ imageUrl, alt }) => {
          editorHandleRef.current?.insertWikiImage({ imageUrl, alt });
        }}
      />
      <WikiInsertMermaidModal
        open={mermaidModalOpen}
        onClose={() => setMermaidModalOpen(false)}
        onInsert={(source) => {
          editorHandleRef.current?.insertWikiMermaid(source);
        }}
      />
      {slashPicker}
      <WikiImageCropModal
        open={!!cropTarget && !!cropModalSrc}
        src={cropModalSrc ?? ''}
        initialCrop={cropInitialRect}
        onClose={() => {
          setCropTarget(null);
          setCropModalSrc(null);
          setCropInitialRect(null);
          cropAttachmentIdRef.current = null;
          if (cropModalBlobRef.current) {
            URL.revokeObjectURL(cropModalBlobRef.current);
            cropModalBlobRef.current = null;
          }
        }}
        onApply={(crop) => {
          if (!cropTarget) return;
          editorHandleRef.current?.patchImageFromElement(cropTarget, { crop });
          setCropTarget(null);
          setCropModalSrc(null);
          setCropInitialRect(null);
          cropAttachmentIdRef.current = null;
          if (cropModalBlobRef.current) {
            URL.revokeObjectURL(cropModalBlobRef.current);
            cropModalBlobRef.current = null;
          }
          showToast({ variant: 'green', message: 'Crop applied' });
        }}
      />
      {lightboxSrc && (
        <WikiImageLightbox
          src={lightboxSrc}
          onClose={() => {
            if (lightboxBlobRef.current) {
              URL.revokeObjectURL(lightboxBlobRef.current);
              lightboxBlobRef.current = null;
            }
            setLightboxSrc(null);
          }}
        />
      )}
    </>
  );
}
