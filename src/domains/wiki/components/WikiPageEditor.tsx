import { activityHref } from '../../../shared/routing/readable-path';
import { useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type WikiPage } from '../api/wiki-api';
import { showToast } from '../../../shared/components/toast';
import ArchivedElementBanner from '../../../shared/components/ArchivedElementBanner';
import { useWikiExportPdfModal } from '../hooks/useWikiExportPdfModal';
import WikiExportPdfModal from './WikiExportPdfModal';
import WikiPageHeader from './WikiPageHeader';
import WikiPageMeta from './WikiPageMeta';
import LazyWikiBlockEditor from './LazyWikiBlockEditor';
import type { WikiBlockEditorHandle } from './wiki-block-editor-types';
import type { MacroBlock } from '../blocks/types';
import WikiContentRenderer from '../macros/WikiContentRenderer';
import MacroConfigPanel from '../macros/MacroConfigPanel';
import PageContextSidebar from '../../../shared/page-context/PageContextSidebar';
import { useWikiAttachments } from '../hooks/useWikiAttachments';
import type { WikiTreeNode } from '../api/wiki-api';
import { findChildNodes } from '../utils/wiki-tree';
import WikiEditorTabs, { type WikiEditorTab } from './WikiEditorTabs';
import WikiFormatToolbar from './WikiFormatToolbar';
import WikiInsertTableModal from './WikiInsertTableModal';
import WikiInsertLinkModal from './WikiInsertLinkModal';
import WikiInsertImageModal from './WikiInsertImageModal';
import WikiInsertMermaidModal, { type WikiMermaidModalMode } from './WikiInsertMermaidModal';
import WikiTableContextBar from './WikiTableContextBar';
import { createEmptyTableMarkdown } from '../blocks/table/wiki-table-model';
import { useWikiSlashCommands } from './WikiSlashCommandHost';
import { useMentionPickerController } from '../../../shared/rich-document/picker/useMentionPickerController';
import WikiImageOverlay from './WikiImageOverlay';
import WikiImageCropModal from './WikiImageCropModal';
import WikiImageLightbox from './WikiImageLightbox';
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
import { usePreferences } from '../../../shared/lib/usePreferences';
import {
  getWikiPageWidth,
  wikiPageWidthNamespace,
  type WikiPageWidth,
} from '../preferences/wiki-page-presentation';
import WikiPageWidthToggle from './WikiPageWidthToggle';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { WikiAutosaveCoordinator } from '../draft/wiki-autosave-coordinator';
import type { WikiDraftSaveStatus } from '../draft/wiki-draft-identities';
import {
  fetchWikiEditLease,
  requestWikiEditHandoff,
  resolveWikiEditHandoff,
  type WikiEditLeaseDto,
} from '../draft/wiki-edit-lease-client';
import WikiDraftStatus from './WikiDraftStatus';
import WikiEditHandoffModal from './WikiEditHandoffModal';
import WikiEditOwnershipBanner from './WikiEditOwnershipBanner';

type Snapshot = {
  title: string;
  contentMarkdown: string;
};

type Props = {
  visibilityAction?: React.ReactNode;
  page: WikiPage;
  tree: WikiTreeNode[];
  workspaceId: string;
  crumbs: WikiBreadcrumb[];
  canView: boolean;
  canEdit: boolean;
  canManage: boolean;
  onNavigate: (pageId: string) => void;
  onSave: (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => Promise<void>;
  onDeletePage: () => void;
  onNewSubPage?: (parentId: string) => void;
  onChangeParent?: () => void;
  onMove?: () => void;
  onDuplicate?: (pageId: string) => void;
  onRelationshipCreated?: () => void;
  /** Mobile opened-page edit. Desktop omits this and keeps the current view/edit header. */
  presentation?: 'desktop' | 'mobile';
  initialMode?: 'view' | 'edit';
  onExitEdit?: () => void;
};

function buildSnapshot(page: WikiPage): Snapshot {
  return {
    title: page.title.trim(),
    contentMarkdown: normalizeWikiMarkdown(page.contentMarkdown),
  };
}

function WikiMacroConfigFields({
  block,
  onChange,
}: {
  block: MacroBlock;
  onChange: (patch: Partial<MacroBlock>) => void;
}) {
  const setAttribute = (key: string, value: string) => {
    onChange({ attributes: { ...block.attributes, [key]: value } });
  };

  if (block.macroType === 'toc') {
    return (
      <div className="wiki-macro-config-form">
        <label>
          Depth
          <select
            value={block.attributes.depth ?? '3'}
            onChange={(e) => setAttribute('depth', e.target.value)}
          >
            <option value="1">H1 only</option>
            <option value="2">H1-H2</option>
            <option value="3">H1-H3</option>
          </select>
        </label>
      </div>
    );
  }

  if (block.macroType === 'callout') {
    return (
      <div className="wiki-macro-config-form">
        <label>
          Type
          <select
            value={block.attributes.type ?? 'info'}
            onChange={(e) => setAttribute('type', e.target.value)}
          >
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="decision">Decision</option>
            <option value="success">Success</option>
            <option value="tip">Tip</option>
          </select>
        </label>
        <label>
          Content
          <textarea
            value={block.body ?? ''}
            rows={6}
            onChange={(e) => onChange({ body: e.target.value })}
          />
        </label>
      </div>
    );
  }

  if (block.macroType === 'child-pages') {
    return (
      <div className="wiki-macro-config-form">
        <label>
          View
          <select
            value={block.attributes.view ?? 'cards'}
            onChange={(e) => setAttribute('view', e.target.value)}
          >
            <option value="cards">Cards</option>
            <option value="list">List</option>
            <option value="gallery">Gallery</option>
          </select>
        </label>
        <label>
          Depth
          <select
            value={block.attributes.depth ?? '2'}
            onChange={(e) => setAttribute('depth', e.target.value)}
          >
            <option value="1">1 level</option>
            <option value="2">2 levels</option>
            <option value="3">3 levels</option>
          </select>
        </label>
      </div>
    );
  }

  if (block.macroType === 'attachments-list' || block.macroType === 'activity-list') {
    return (
      <div className="wiki-macro-config-form">
        <label>
          Sort
          <input
            value={block.attributes.sort ?? ''}
            placeholder="name, updated, created"
            onChange={(e) => setAttribute('sort', e.target.value)}
          />
        </label>
        <label>
          Direction
          <select
            value={block.attributes.direction ?? 'asc'}
            onChange={(e) => setAttribute('direction', e.target.value)}
          >
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </label>
      </div>
    );
  }

  return (
    <p style={{ fontSize: 13, color: '#667085' }}>
      This macro is preserved by the registry, but it does not expose editable fields yet.
    </p>
  );
}

export default function WikiPageEditor({
  visibilityAction,
  page,
  tree,
  workspaceId,
  crumbs,
  canView,
  canEdit,
  canManage,
  onNavigate,
  onSave,
  onDeletePage,
  onNewSubPage,
  onChangeParent,
  onMove,
  onDuplicate,
  onRelationshipCreated,
  presentation = 'desktop',
  initialMode = 'view',
  onExitEdit,
}: Props) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'view' | 'edit'>(presentation === 'mobile' ? initialMode : 'view');
  const [editTab, setEditTab] = useState<WikiEditorTab>('editor');
  const [snapshot, setSnapshot] = useState<Snapshot>(() => buildSnapshot(page));
  const [title, setTitle] = useState(page.title);
  const [editMarkdown, setEditMarkdown] = useState(page.contentMarkdown);
  const [editorInitialMarkdown, setEditorInitialMarkdown] = useState(page.contentMarkdown);
  /** NG-772-P1 — canonical Markdown at edit entry / last successful save (skip no-op PUT). */
  const [contentBaseline, setContentBaseline] = useState(() =>
    normalizeWikiMarkdown(page.contentMarkdown)
  );
  /**
   * Editor mount can canonicalize whitespace (e.g. collapse a blank line before a macro)
   * without a user edit. Baseline is captured from a post-mount flush (see handleEdit).
   */
  const contentBaselineReadyRef = useRef(true);
  /** True after the user types or runs an insert/configure that changes markdown. */
  const userEditedRef = useRef(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [editSession, setEditSession] = useState(0);
  const [saving, setSaving] = useState(false);
  /** NG-774 — draft autosave + exclusive ownership chrome. */
  const [draftSaveStatus, setDraftSaveStatus] = useState<WikiDraftSaveStatus>('idle');
  const [leaseState, setLeaseState] = useState<WikiEditLeaseDto | null>(null);
  const [ownershipBlocked, setOwnershipBlocked] = useState(false);
  const [requestingControl, setRequestingControl] = useState(false);
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [hasUnpublishedDraft, setHasUnpublishedDraft] = useState(false);
  /** NG-774-P6 — Edit click in progress (lease check / acquire). */
  const [editChecking, setEditChecking] = useState(false);
  const autosaveRef = useRef<WikiAutosaveCoordinator | null>(null);
  const editMarkdownRef = useRef(editMarkdown);
  editMarkdownRef.current = editMarkdown;
  const { preferences, setNamespace } = usePreferences();
  const pageWidth = getWikiPageWidth(preferences);
  const handlePageWidthChange = useCallback(
    (width: WikiPageWidth) => {
      void setNamespace('wikiPage', wikiPageWidthNamespace(width), { source: 'user' });
    },
    [setNamespace]
  );

  useEffect(() => {
    const onPasteSanitized = () => {
      showToast({
        variant: 'yellow',
        message: 'Some pasted formatting was removed',
      });
    };
    window.addEventListener('nogy:wiki-paste-sanitized', onPasteSanitized);
    return () => window.removeEventListener('nogy:wiki-paste-sanitized', onPasteSanitized);
  }, []);
  const [error, setError] = useState<string | null>(null);
  const {
    open: pdfModalOpen,
    phase: pdfModalPhase,
    errorMessage: pdfErrorMessage,
    exporting: exportingPdf,
    startExport: startPdfExport,
    download: downloadPdf,
    close: closePdfModal,
  } = useWikiExportPdfModal({ pageId: page.id, pageTitle: page.title });
  const [versionConflict, setVersionConflict] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageReplaceBlockId, setImageReplaceBlockId] = useState<string | null>(null);
  const [mermaidModal, setMermaidModal] = useState<{
    open: boolean;
    mode: WikiMermaidModalMode;
    blockId: string | null;
    initialSource?: string;
  }>({ open: false, mode: 'add', blockId: null });
  const openMermaidAdd = useCallback(() => {
    setMermaidModal({ open: true, mode: 'add', blockId: null, initialSource: undefined });
  }, []);
  const closeMermaidModal = useCallback(() => {
    setMermaidModal((prev) => ({ ...prev, open: false, blockId: null, initialSource: undefined }));
  }, []);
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
  const [macroConfigInfo, setMacroConfigInfo] = useState<{
    blockId: string;
    macroType: string;
  } | null>(null);
  const [macroConfigBlock, setMacroConfigBlock] = useState<MacroBlock | null>(null);
  // NG-748: list fetch only when view macros need it or user is editing (images use src URLs directly).
  const needsAttachmentList =
    mode === 'edit' ||
    /attachments-list|\{\{\s*attachments/i.test(page.contentMarkdown);
  const { attachments, downloadAttachment } = useWikiAttachments(page.id, {
    enabled: needsAttachmentList,
  });

  const downloadAttachmentById = useCallback(
    (attachmentId: string) => {
      const att = attachments.find((a) => a.attachmentId === attachmentId);
      void downloadAttachment(attachmentId, att?.fileName ?? 'attachment');
    },
    [attachments, downloadAttachment]
  );
  const lightboxBlobRef = useRef<string | null>(null);
  const editorHandleRef = useRef<WikiBlockEditorHandle | null>(null);
  const markdownTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editorMountRef = useRef<HTMLDivElement>(null);

  const {
    picker: slashPicker,
    onEditorKeyDown: onSlashKeyDown,
    onEditorKeyUp: onSlashKeyUp,
    syncSlashFromEditor,
    pickInsertCommand,
  } = useWikiSlashCommands({
    wikiPageId: page.id,
    editorRef: editorHandleRef,
    onOpenImageModal: () => {
      setImageReplaceBlockId(null);
      setImageModalOpen(true);
    },
    onOpenMermaidModal: openMermaidAdd,
    onOpenTableModal: () => setTableModalOpen(true),
    onRelationshipCreated,
  });

  const {
    picker: mentionPicker,
    syncMentionFromEditor,
    onEditorKeyDown: onMentionKeyDown,
    onEditorKeyUp: onMentionKeyUp,
  } = useMentionPickerController({
    editorRef: editorHandleRef,
    sourceKind: 'WIKI_PAGE',
    sourceId: page.id,
    enabled: mode === 'edit' && editTab === 'editor',
  });

  useEffect(() => {
    if (mode !== 'edit' || editTab !== 'editor') return;
    const isEditorEvent = (e: KeyboardEvent) => {
      const root = editorMountRef.current;
      if (!root) return false;
      const target = e.target as Node | null;
      const active = document.activeElement;
      const inside = Boolean((target && root.contains(target)) || (active && root.contains(active)));
      return inside;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isEditorEvent(e)) return;
      onMentionKeyDown(e);
      onSlashKeyDown(e);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!isEditorEvent(e)) return;
      onMentionKeyUp(e);
      onSlashKeyUp(e);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, editTab, onSlashKeyDown, onSlashKeyUp, onMentionKeyDown, onMentionKeyUp]);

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
    const seed = normalizeWikiMarkdown(page.contentMarkdown);
    setSnapshot(buildSnapshot(page));
    setTitle(page.title);
    setEditMarkdown(page.contentMarkdown);
    setEditorInitialMarkdown(seed);
    setContentBaseline(seed);
    setError(null);
    setVersionConflict(false);
    if (presentation !== 'mobile') setMode('view');
    setEditTab('editor');
    setActiveTableCell(null);
    setActiveImage(null);
    setCropTarget(null);
    setCropModalSrc(null);
    setLightboxSrc(null);
    setRenamingTitle(false);
    const prev = autosaveRef.current;
    autosaveRef.current = null;
    if (prev) void prev.stop({ releaseLease: true, flush: false });
    setDraftSaveStatus('idle');
    setLeaseState(null);
    setOwnershipBlocked(false);
    setHasUnpublishedDraft(false);
    setEditChecking(false);
  }, [page.id, page.title, page.contentMarkdown, page.versionNumber, presentation]);

  useEffect(() => {
    return () => {
      const c = autosaveRef.current;
      autosaveRef.current = null;
      if (c) void c.stop({ releaseLease: true, flush: true });
    };
  }, []);

  // NG-774-P6 — prefetch lease on view so Edit can short-circuit without waiting
  useEffect(() => {
    if (!canEdit || mode !== 'view' || ownershipBlocked) return;
    let cancelled = false;
    const load = async () => {
      try {
        const lease = await fetchWikiEditLease(page.id);
        if (!cancelled) setLeaseState(lease);
      } catch {
        /* ignore — Edit will re-check */
      }
    };
    void load();
    const id = window.setInterval(() => {
      void load();
    }, 20_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [canEdit, mode, ownershipBlocked, page.id]);

  // Poll lease while editing as holder (handoff) or while waiting for control
  useEffect(() => {
    if (!canEdit) return;
    if (mode !== 'edit' && !ownershipBlocked) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const lease = await fetchWikiEditLease(page.id);
        if (cancelled) return;
        setLeaseState(lease);
        if (ownershipBlocked && (!lease.holderUserId || lease.isHolder)) {
          // Expiry or handoff assigned — clear banner; click Edit / Resume to acquire session
          setOwnershipBlocked(false);
          showToast({
            variant: 'yellow',
            message: lease.isHolder
              ? 'Editing control is available. Click Edit to start.'
              : 'The previous editor left. Click Edit to take control.',
          });
        }
      } catch {
        /* ignore */
      }
    };
    const id = window.setInterval(() => {
      void tick();
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [canEdit, mode, ownershipBlocked, page.id]);

  // NG-748: useWikiAttachments already auto-loads on pageId — do not call load() again (was double-fetch).

  const childNodes = useMemo(() => findChildNodes(tree, page.id), [tree, page.id]);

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

  const blockForOwnership = useCallback((lease: WikiEditLeaseDto) => {
    setLeaseState(lease);
    setOwnershipBlocked(true);
    autosaveRef.current = null;
  }, []);

  const handleEdit = () => {
    if (editChecking) return;
    void (async () => {
      setEditChecking(true);
      try {
        // NG-774-P6 — if we already know another holder, show Request control immediately
        if (leaseState?.holderUserId && !leaseState.isHolder) {
          blockForOwnership(leaseState);
          void fetchWikiEditLease(page.id).then(setLeaseState).catch(() => undefined);
          return;
        }

        // Fast peek before coordinator (avoids waiting on client-config when locked)
        try {
          const peek = await fetchWikiEditLease(page.id);
          setLeaseState(peek);
          if (peek.holderUserId && !peek.isHolder) {
            blockForOwnership(peek);
            return;
          }
        } catch {
          /* continue — acquire path below */
        }

        const prev = autosaveRef.current;
        if (prev) await prev.stop({ releaseLease: true, flush: false });
        const liveCoord = new WikiAutosaveCoordinator({
          workspaceId,
          pageId: page.id,
          publishedVersion: page.versionNumber,
          getMarkdown: () => normalizeWikiMarkdown(editMarkdownRef.current),
          onStatus: setDraftSaveStatus,
          onLease: setLeaseState,
        });
        autosaveRef.current = liveCoord;
        try {
          const { lease, draft } = await liveCoord.start();
          setLeaseState(lease);
          if (!lease.isHolder) {
            blockForOwnership(lease);
            await liveCoord.stop({ releaseLease: false, flush: false });
            return;
          }
          setOwnershipBlocked(false);
          const seed = normalizeWikiMarkdown(
            draft?.hasUnpublishedDraft
              ? draft.contentMarkdown
              : snapshot.contentMarkdown
          );
          setEditorInitialMarkdown(seed);
          setEditMarkdown(seed);
          setContentBaseline(seed);
          contentBaselineReadyRef.current = false;
          userEditedRef.current = false;
          setHasUnsavedChanges(false);
          setHasUnpublishedDraft(Boolean(draft?.hasUnpublishedDraft));
          setTitle(snapshot.title);
          setEditTab('editor');
          setEditSession((n) => n + 1);
          setActiveTableCell(null);
          setActiveImage(null);
          setMode('edit');
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              void (async () => {
                const flushed =
                  (await editorHandleRef.current?.flushMarkdownForTab()) ?? seed;
                const canonical = normalizeWikiMarkdown(flushed);
                setEditMarkdown(canonical);
                setContentBaseline(canonical);
                contentBaselineReadyRef.current = true;
              })();
            });
          });
        } catch (e) {
          const code = (e as { code?: string; status?: number })?.code;
          const status = (e as { status?: number })?.status;
          if (code === 'LEASE_HELD' || status === 409) {
            try {
              const lease = await fetchWikiEditLease(page.id);
              blockForOwnership(lease);
              return;
            } catch {
              /* fall through */
            }
          }
          // Lifecycle unavailable — fall back to classic edit
          const seed = normalizeWikiMarkdown(snapshot.contentMarkdown);
          setEditorInitialMarkdown(seed);
          setEditMarkdown(seed);
          setContentBaseline(seed);
          contentBaselineReadyRef.current = false;
          userEditedRef.current = false;
          setHasUnsavedChanges(false);
          setTitle(snapshot.title);
          setEditTab('editor');
          setEditSession((n) => n + 1);
          setMode('edit');
        }
      } finally {
        setEditChecking(false);
      }
    })();
  };

  /** Close editor; keep shared draft on server (Q774.3). */
  const handleCloseEdit = () => {
    void (async () => {
      const c = autosaveRef.current;
      autosaveRef.current = null;
      if (c) {
        await c.stop({ releaseLease: true, flush: true });
        setHasUnpublishedDraft(true);
      }
      setDraftSaveStatus('idle');
      setLeaseState(null);
      setTitle(snapshot.title);
      setEditMarkdown(snapshot.contentMarkdown);
      userEditedRef.current = false;
      setHasUnsavedChanges(false);
      setMode('view');
      setEditTab('editor');
      setActiveTableCell(null);
      setActiveImage(null);
      setError(null);
      setVersionConflict(false);
      onExitEdit?.();
    })();
  };

  const handleCancel = handleCloseEdit;

  const handleDiscardDraft = () => {
    setDiscardOpen(true);
  };

  const confirmDiscardDraft = () => {
    void (async () => {
      const c = autosaveRef.current;
      try {
        if (c?.isHolder()) await c.discardDraft();
      } catch (e) {
        showToast({
          variant: 'red',
          message: (e as Error)?.message || 'Could not discard draft',
        });
        setDiscardOpen(false);
        return;
      }
      autosaveRef.current = null;
      if (c) await c.stop({ releaseLease: true, flush: false });
      setDiscardOpen(false);
      setHasUnpublishedDraft(false);
      setDraftSaveStatus('idle');
      setLeaseState(null);
      setTitle(snapshot.title);
      setEditMarkdown(snapshot.contentMarkdown);
      userEditedRef.current = false;
      setHasUnsavedChanges(false);
      setMode('view');
      setEditTab('editor');
      setActiveTableCell(null);
      setActiveImage(null);
      setError(null);
      setVersionConflict(false);
      onExitEdit?.();
    })();
  };

  const markUserEdited = useCallback(() => {
    userEditedRef.current = true;
    setHasUnsavedChanges(true);
    autosaveRef.current?.notifyDirty();
  }, []);

  const handleTitleDraftChange = useCallback(
    (value: string) => {
      setTitle(value);
      if (mode === 'edit' && value.trim() !== snapshot.title.trim()) {
        markUserEdited();
      }
    },
    [mode, snapshot.title, markUserEdited]
  );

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
        contentBaselineReadyRef.current = false;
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
    const contentMarkdown = normalizeWikiMarkdown(rawMd);
    const nextTitle = title.trim();
    const titleDirty = nextTitle !== page.title.trim();
    if (!contentBaselineReadyRef.current) {
      setContentBaseline(contentMarkdown);
      contentBaselineReadyRef.current = true;
    }
    // Prefer intentional edit signals over byte-diff: mount/Toast can canonicalize
    // whitespace without a user action (P0 blank-line-before-macro case).
    const contentDirty = userEditedRef.current;
    // NG-772-P1 / P0: identical PUT creates a new version — skip when nothing changed.
    if (!contentDirty && !titleDirty) {
      userEditedRef.current = false;
      setHasUnsavedChanges(false);
      setMode('view');
      setEditTab('editor');
      setActiveTableCell(null);
      setActiveImage(null);
      onExitEdit?.();
      return;
    }
    const payload = {
      title: nextTitle,
      contentMarkdown,
      lastKnownVersionNumber: page.versionNumber,
    };
    setSaving(true);
    setError(null);
    setVersionConflict(false);
    try {
      const coord = autosaveRef.current;
      if (coord?.isLifecycleEnabled() && coord.isHolder()) {
        editMarkdownRef.current = contentMarkdown;
        await coord.flushServer();
      }
      await onSave(payload);
      if (coord?.isHolder()) {
        try {
          await coord.discardDraft();
        } catch {
          /* published via legacy PUT; draft may already match */
        }
        await coord.stop({ releaseLease: true, flush: false });
        autosaveRef.current = null;
        setDraftSaveStatus('idle');
        setLeaseState(null);
      }
      setHasUnpublishedDraft(false);
      setContentBaseline(contentMarkdown);
      userEditedRef.current = false;
      setHasUnsavedChanges(false);
      setMode('view');
      setEditTab('editor');
      setActiveTableCell(null);
      setActiveImage(null);
      onExitEdit?.();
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

  const sidebarMarkdown =
    mode === 'edit' ? normalizeWikiMarkdown(editMarkdown) : viewMarkdown;
  const showMacroConfig = mode === 'edit' && editTab === 'editor' && macroConfigInfo;

  const isArchived = Boolean(page.archivedAt);

  const handleExportPdf = useCallback(() => {
    if (!canView || exportingPdf) return;
    startPdfExport();
  }, [canView, exportingPdf, startPdfExport]);

  const pendingHandoff =
    mode === 'edit' && leaseState?.isHolder && leaseState.pendingHandoff
      ? leaseState.pendingHandoff
      : null;

  const editor = (
    <>
      {versionConflict && (
        <div className="wiki-conflict-banner">
          <span>This page was modified by someone else.</span>
          <button type="button" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      )}
      {ownershipBlocked && leaseState && !leaseState.isHolder ? (
        <WikiEditOwnershipBanner
          lease={leaseState}
          requesting={requestingControl}
          onViewPublished={() => setOwnershipBlocked(false)}
          onRequestControl={() => {
            void (async () => {
              setRequestingControl(true);
              try {
                const lease = await requestWikiEditHandoff(page.id);
                setLeaseState(lease);
                showToast({
                  variant: 'yellow',
                  message: 'Editing control requested. Waiting for the current editor.',
                });
              } catch (e) {
                showToast({
                  variant: 'red',
                  message: (e as Error)?.message || 'Could not request control',
                });
              } finally {
                setRequestingControl(false);
              }
            })();
          }}
        />
      ) : null}
      {mode === 'view' && hasUnpublishedDraft ? (
        <div className="wiki-conflict-banner" role="status">
          <span>This page has an unpublished draft.</span>
          {canEdit ? (
            <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-primary" onClick={handleEdit}>
              Resume draft
            </button>
          ) : null}
        </div>
      ) : null}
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
        canView={canView}
        canEdit={canEdit}
        canManage={canManage}
        saving={saving}
        hasUnsavedChanges={
          hasUnsavedChanges || (mode === 'edit' && title.trim() !== snapshot.title.trim())
        }
        exportingPdf={exportingPdf}
        pageTitle={headerTitle}
        titleEditing={titleEditingInCrumb}
        titleDraft={title}
        onTitleDraftChange={handleTitleDraftChange}
        onStartTitleEdit={handleStartTitleEdit}
        onCommitTitleEdit={handleCommitTitleEdit}
        onCancelTitleEdit={handleCancelTitleEdit}
        commitTitleOnBlur={mode === 'view'}
        leadingActions={
          presentation !== 'mobile' ? (
            <>{mode === 'view' && visibilityAction}<WikiPageWidthToggle
              width={pageWidth}
              onChange={handlePageWidthChange}
              disabled={saving}
            /></>
          ) : null
        }
        draftStatusSlot={
          mode === 'edit' ? (
            <WikiDraftStatus
              status={draftSaveStatus}
              hasUnpublishedDraft={hasUnpublishedDraft}
              publishing={saving}
            />
          ) : undefined
        }
        onNavigate={onNavigate}
        onEdit={handleEdit}
        editBusy={editChecking}
        onSave={() => void handleSave()}
        onCancel={handleCancel}
        onCloseEdit={handleCloseEdit}
        onDiscardDraft={handleDiscardDraft}
        onDeletePage={onDeletePage}
        onExportPdf={canView ? handleExportPdf : undefined}
        onNewSubPage={onNewSubPage ? () => onNewSubPage(page.id) : undefined}
        onChangeParent={onChangeParent}
        onMove={onMove}
        onDuplicate={onDuplicate ? () => onDuplicate(page.id) : undefined}
      />
      <WikiEditHandoffModal
        isOpen={Boolean(pendingHandoff)}
        requesterName={pendingHandoff?.requesterName?.trim() || 'Another user'}
        busy={handoffBusy}
        onDeny={() => {
          void (async () => {
            const c = autosaveRef.current;
            if (!c || c.getFencingToken() == null) return;
            setHandoffBusy(true);
            try {
              const lease = await resolveWikiEditHandoff(page.id, {
                sessionId: c.getSessionId(),
                fencingToken: c.getFencingToken()!,
                accept: false,
                requestId: pendingHandoff?.id,
              });
              setLeaseState(lease);
            } catch (e) {
              showToast({
                variant: 'red',
                message: (e as Error)?.message || 'Could not deny request',
              });
            } finally {
              setHandoffBusy(false);
            }
          })();
        }}
        onAccept={() => {
          void (async () => {
            const c = autosaveRef.current;
            if (!c || c.getFencingToken() == null) return;
            setHandoffBusy(true);
            try {
              await c.flushServer();
              const lease = await resolveWikiEditHandoff(page.id, {
                sessionId: c.getSessionId(),
                fencingToken: c.getFencingToken()!,
                accept: true,
                requestId: pendingHandoff?.id,
              });
              setLeaseState(lease);
              autosaveRef.current = null;
              await c.stop({ releaseLease: false, flush: false });
              setHasUnpublishedDraft(true);
              setDraftSaveStatus('idle');
              setMode('view');
              setEditTab('editor');
              userEditedRef.current = false;
              setHasUnsavedChanges(false);
              showToast({
                variant: 'yellow',
                message: 'Editing control released. Draft remains unpublished.',
              });
              onExitEdit?.();
            } catch (e) {
              showToast({
                variant: 'red',
                message: (e as Error)?.message || 'Could not release control',
              });
            } finally {
              setHandoffBusy(false);
            }
          })();
        }}
      />
      <ConfirmDeleteModal
        isOpen={discardOpen}
        title="Discard draft?"
        message="This discards the unpublished shared draft and returns to the published page. This cannot be undone."
        itemLabel={page.title}
        requireTypedConfirm={false}
        confirmButtonLabel="Discard draft"
        onConfirm={confirmDiscardDraft}
        onCancel={() => setDiscardOpen(false)}
      />
      {mode === 'edit' && (
        <>
          <WikiEditorTabs activeTab={editTab} onTabChange={handleTabChange} />
          {editTab === 'editor' && (
            <WikiFormatToolbar
              editorRef={editorHandleRef}
              onInsertSeparator={() => {
                markUserEdited();
                editorHandleRef.current?.insertSeparatorBlock();
              }}
              onInsertTable={() => {
                markUserEdited();
                setTableModalOpen(true);
              }}
              onInsertLink={() => {
                markUserEdited();
                setLinkModalOpen(true);
              }}
              onInsertImage={() => {
                markUserEdited();
                setImageReplaceBlockId(null);
                setImageModalOpen(true);
              }}
              onInsertMermaid={() => {
                markUserEdited();
                openMermaidAdd();
              }}
              onPickInsertCommand={(cmd) => {
                markUserEdited();
                pickInsertCommand(cmd);
              }}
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
          <div className={`wiki-content-inner is-width-${pageWidth}`}>
            {mode === 'view' ? (
              <>
                <h1 className="wiki-view-title">{page.title}</h1>
                <WikiPageMeta page={page} tags={[]} />
                <hr className="wiki-meta-divider" />
                <WikiContentRenderer
                  markdown={viewMarkdown}
                  pageId={page.id}
                  childNodes={childNodes}
                  attachments={attachments}
                  isEditing={false}
                  onNavigate={onNavigate}
                  onDiagramOpen={(source) => {
                    setMermaidModal({
                      open: true,
                      mode: 'view',
                      blockId: null,
                      initialSource: source,
                    });
                  }}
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
                  onDownloadAttachment={downloadAttachmentById}
                  onOpenActivity={(activityId, wsId) => {
                    navigate(activityHref(wsId, activityId));
                  }}
                />
              </>
            ) : (
              <>
                <input
                  className="wiki-edit-title"
                  value={title}
                  onChange={(e) => handleTitleDraftChange(e.target.value)}
                  placeholder="Untitled page"
                  aria-label="Page title"
                />
                <WikiPageMeta page={page} tags={[]} />
                <hr className="wiki-meta-divider" />
                {editTab === 'editor' ? (
                  <div className="wiki-editor-mount" ref={editorMountRef}>
                    <LazyWikiBlockEditor
                      key={`${page.id}-${editSession}`}
                      ref={editorHandleRef}
                      initialMarkdown={editorInitialMarkdown}
                      pageId={page.id}
                      childNodes={childNodes}
                      attachments={attachments}
                      onMarkdownChange={handleEditorChange}
                      onEditorInput={() => {
                        markUserEdited();
                        syncMentionFromEditor();
                        syncSlashFromEditor();
                      }}
                      onMacroConfigure={(blockId, macroType) => {
                        setMacroConfigInfo({ blockId, macroType });
                        setMacroConfigBlock(editorHandleRef.current?.getMacroBlock(blockId) ?? null);
                      }}
                      onReplaceImageBlock={(blockId) => {
                        setImageReplaceBlockId(blockId);
                        setImageModalOpen(true);
                      }}
                      onOpenDiagramModal={(blockId, source) => {
                        setMermaidModal({
                          open: true,
                          mode: 'edit',
                          blockId,
                          initialSource: source,
                        });
                      }}
                      onTableCellClick={setActiveTableCell}
                      onImageClick={setActiveImage}
                      onNavigate={onNavigate}
                      onDownloadAttachment={downloadAttachmentById}
                      onOpenActivity={(activityId, wsId) => {
                        navigate(activityHref(wsId, activityId));
                      }}
                    />
                  </div>
                ) : (
                  <div className="wiki-markdown-mount">
                    <textarea
                      ref={markdownTextareaRef}
                      className="wiki-markdown-source"
                      value={editMarkdown}
                      spellCheck={false}
                      onChange={(e) => {
                        markUserEdited();
                        setEditMarkdown(e.target.value);
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {presentation !== 'mobile' && !(mode === 'edit' && editTab === 'editor') && (
          <PageContextSidebar pageId={page.id} markdown={sidebarMarkdown} canEdit={canEdit} />
        )}
        {showMacroConfig && macroConfigInfo && macroConfigBlock && (
          <MacroConfigPanel
            macroType={macroConfigInfo.macroType}
            onClose={() => {
              setMacroConfigInfo(null);
              setMacroConfigBlock(null);
            }}
          >
            <WikiMacroConfigFields
              block={macroConfigBlock}
              onChange={(patch) => {
                userEditedRef.current = true;
                setMacroConfigBlock((current) =>
                  current
                    ? { ...current, ...patch, attributes: patch.attributes ?? current.attributes }
                    : current
                );
              }}
            />
            <div className="wiki-macro-config-actions">
              <button
                type="button"
                className="wiki-macro-config-save"
                onClick={() => {
                  userEditedRef.current = true;
                  editorHandleRef.current?.updateMacroBlock(macroConfigInfo.blockId, macroConfigBlock);
                  setMacroConfigInfo(null);
                  setMacroConfigBlock(null);
                }}
              >
                Save
              </button>
            </div>
          </MacroConfigPanel>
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
                showToast({ variant: 'yellow', message: 'Crop is not supported for this image URL' });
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
          markUserEdited();
          editorHandleRef.current?.saveMentionInsertSelection();
          editorHandleRef.current?.insertMentionMarkdown(createEmptyTableMarkdown(rows, cols));
        }}
      />
      <WikiInsertLinkModal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        onInsert={(text, url) => {
          markUserEdited();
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
        onClose={() => {
          setImageModalOpen(false);
          setImageReplaceBlockId(null);
        }}
        onInsert={({ imageUrl, alt }) => {
          markUserEdited();
          if (imageReplaceBlockId) {
            editorHandleRef.current?.replaceWikiImage(imageReplaceBlockId, {
              imageUrl,
              alt,
              width: 700,
            });
          } else {
            editorHandleRef.current?.insertWikiImage({ imageUrl, alt, width: 700 });
          }
          setImageModalOpen(false);
          setImageReplaceBlockId(null);
        }}
      />
      <WikiInsertMermaidModal
        open={mermaidModal.open}
        mode={mermaidModal.mode}
        initialSource={mermaidModal.initialSource}
        onClose={closeMermaidModal}
        onInsert={(source) => {
          if (mermaidModal.mode === 'view') return;
          markUserEdited();
          if (mermaidModal.mode === 'edit' && mermaidModal.blockId) {
            editorHandleRef.current?.updateDiagramBlock(mermaidModal.blockId, source);
          } else {
            editorHandleRef.current?.insertWikiMermaid(source);
          }
        }}
      />
      {slashPicker}
      {mentionPicker}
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
          showToast({ variant: 'green', message: 'Crop applied', icon: { name: 'FileImage' } });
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
      <WikiExportPdfModal
        open={pdfModalOpen}
        phase={pdfModalPhase}
        pageTitle={page.title}
        errorMessage={pdfErrorMessage}
        onDownload={downloadPdf}
        onClose={closePdfModal}
      />
    </>
  );

  if (presentation === 'mobile') {
    return <div className="mobile-wiki-editor">{editor}</div>;
  }
  return editor;
}
