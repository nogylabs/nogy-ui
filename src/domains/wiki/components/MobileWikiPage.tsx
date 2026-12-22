import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  Copy,
  FileDown,
  FilePlus,
  FolderInput,
  MoreVertical,
  PenLine,
  X,
} from 'lucide-react';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { NgLoading } from '../../../shared/loading';
import { showToast } from '../../../shared/components/toast';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import {
  ARCHIVE_ITEM_COLOR,
  activityActionsMenuItemStyle,
  activityActionsMenuPanelStyle,
} from '../../activities/components/activity-actions-menu.constants';
import {
  prefetchWikiEditorOnIntent,
  scheduleWikiEditorIdlePrefetch,
} from '../prefetch/wiki-prefetch';
import {
  archiveWikiPage,
  branchItemToTreeNode,
  createWikiPage,
  duplicateWikiPage,
  fetchWikiBranch,
  fetchWikiPage,
  fetchWikiPageAncestors,
  updateWikiPage,
  isWikiRestrictedAccess,
  type WikiNavAncestorItem,
  type WikiPage,
  type WikiRestrictedAccess,
  type WikiTreeNode,
} from '../api/wiki-api';
import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import { knowledgeFeedHref } from '../../../shared/lib/knowledgeFeedPaths';
import { useWikiAttachments } from '../hooks/useWikiAttachments';
import WikiContentRenderer from '../macros/WikiContentRenderer';
import WikiImageLightbox from './WikiImageLightbox';
import WikiPageMeta from './WikiPageMeta';
import WikiPageEditor from './WikiPageEditor';
import MobileWikiChildList from './MobileWikiChildList';
import WikiCreatePageModal from './WikiCreatePageModal';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import MobileWikiMovePanel from './MobileWikiMovePanel';
import { useWikiExportPdfModal } from '../hooks/useWikiExportPdfModal';
import WikiExportPdfModal from './WikiExportPdfModal';
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';
import { isWikiHomeNode, WIKI_HOME_TITLE } from '../utils/wiki-tree';
import { wikiPagePath } from '../utils/wiki-page-path';
import '../styles/wiki-content.css';
import '../styles/wiki-shell.css';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

type WikiNavState = {
  wikiNav?: boolean;
  startEditing?: boolean;
};

function hasChildPagesMacro(markdown: string): boolean {
  return /\{\{\s*child-pages\b/.test(markdown);
}

export default function MobileWikiPage({renderVisibility}:{renderVisibility?:(wid:string,pid:string)=>React.ReactNode}) {
  const [publisher,setPublisher]=useState(false);
  const { workspaceId, pageId } = useWorkspaceRouteIds();
  const navigate = useNavigate();
  const location = useLocation();
  const [children, setChildren] = useState<WikiTreeNode[]>([]);
  const [ancestors, setAncestors] = useState<WikiNavAncestorItem[]>([]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [restricted, setRestricted] = useState<WikiRestrictedAccess | null>(null);
  const [canView, setCanView] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [moveTarget, setMoveTarget] = useState<{
    pageId: string;
    pageTitle: string;
    workspaceId: string;
  } | null>(null);
  const [parentSearchExpanded, setParentSearchExpanded] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const {
    open: pdfModalOpen,
    phase: pdfModalPhase,
    errorMessage: pdfErrorMessage,
    exporting: exportingPdf,
    startExport: startPdfExport,
    download: downloadPdf,
    close: closePdfModal,
  } = useWikiExportPdfModal({ pageId: page?.id, pageTitle: page?.title ?? '' });
  const { attachments, downloadAttachment } = useWikiAttachments(page?.id);

  const parent = useMemo(() => {
    if (!page?.parentPageId) return null;
    const fromAncestors = ancestors.find((a) => a.id === page.parentPageId);
    return fromAncestors
      ? ({ id: fromAncestors.id, title: fromAncestors.title } as WikiTreeNode)
      : null;
  }, [page, ancestors]);
  const crumbs = useMemo(() => {
    if (!page) return [];
    return [...ancestors.map((a) => ({ id: a.id, title: a.title })), { id: page.id, title: page.title }];
  }, [ancestors, page]);
  // Minimal tree for editor APIs that still accept WikiTreeNode[].
  const tree = useMemo((): WikiTreeNode[] => {
    if (!page) return [];
    return [
      {
        id: page.id,
        title: page.title,
        slug: page.slug,
        sortOrder: page.sortOrder,
        versionNumber: page.versionNumber,
        updatedAt: page.updatedAt,
        hasChildren: children.length > 0,
        childrenLoaded: true,
        children,
      },
    ];
  }, [page, children]);

  const goToPage = useCallback((id: string) => {
    if (!workspaceId) return;
    navigate(wikiPagePath(workspaceId, id, children.find((row) => row.id === id)?.canonicalPath ?? ancestors.find((row) => row.id === id)?.canonicalPath), {
      state: { wikiNav: true } satisfies WikiNavState,
    });
  }, [navigate, workspaceId, children, ancestors]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoading(true);
    setPage(null);
    setError(null);
    setRestricted(null);
    setEditing(false);
    setPublisher(false);
    setCanEdit(false);
    void (async () => {
      try {
        const token = localStorage.getItem('token');
        const base = getRuntimeApiBase();
        const capsRes = await fetch(`${base}/api/workspaces/${workspaceId}/capabilities`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        });
        if (cancelled) return;
        let canEditPage = false;
        if (capsRes.ok) {
          const caps = await capsRes.json();
          if (caps.canViewWiki === false) {
            setCanView(false);
            setLoading(false);
            return;
          }
          canEditPage = caps.canEditWiki === true;
          setCanEdit(canEditPage);
          setCanManage(caps.canManageWiki === true);
          setPublisher((caps.workspaceType==='DOCUMENTATION'||caps.workspaceType==='SERVICE_DESK')&&canEditPage);
        } else {
          setCanManage(false);
        }
        if (!pageId) {
          setLoading(false);
          return;
        }
        const [result, ancestorItems, childBranch] = await Promise.all([
          fetchWikiPage(pageId),
          fetchWikiPageAncestors(pageId),
          fetchWikiBranch(workspaceId, { parentId: pageId, limit: 50 }),
        ]);
        if (cancelled) return;
        setAncestors(ancestorItems);
        setChildren(childBranch.items.map(branchItemToTreeNode));
        if (isWikiRestrictedAccess(result)) {
          setRestricted(result);
          setPage(null);
        } else {
          setPage(result);
          if (canEditPage && (location.state as WikiNavState | null)?.startEditing) setEditing(true);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load wiki');      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, pageId, navigate, location.state]);

  useEffect(() => {
    const base =
      (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || '';
    const token = localStorage.getItem('token');
    fetch(`${base}/api/workspaces`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setWorkspaces(
          list.map((workspace: WorkspaceSelectorOption) => ({
            id: workspace.id,
            name: workspace.name,
            slug: workspace.slug,
            type: workspace.type,
          })),
        );
      })
      .catch(() => setWorkspaces([]));
  }, []);

  /** X closes reader and returns to prior surface (activity, search, prior wiki, …). */
  const handleClose = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
      return;
    }
    if (workspaceId) {
      navigate(knowledgeFeedHref('wiki', workspaceId));
    }
  };

  if (!workspaceId) return <p style={{ padding: 20 }}>Select a workspace.</p>;
  if (!canView) return <p style={{ padding: 20, color: '#667085' }}>You do not have permission to view this wiki.</p>;
  if (restricted) {
    return (
      <ArchivedElementRestrictedView
        kind="wiki"
        elementLabel={`${restricted.key} - ${restricted.title}`}
        workspaceId={restricted.workspaceId}
        archivedAt={restricted.archivedAt}
        archivedBy={restricted.archivedBy}
      />
    );
  }

  const showChildren = Boolean(page && children.length > 0 && !hasChildPagesMacro(page.contentMarkdown));
  const allowEdit = Boolean(page && canEdit && !page.archivedAt);
  const allowManage = Boolean(page && canManage && !page.archivedAt && !isWikiHomeNode(page));
  /** Same entry as swipe Move: non-home, not archived. Server still enforces manage. */
  const allowMove = Boolean(page && workspaceId && !page.archivedAt && !isWikiHomeNode(page));
  const showActionsMenu = Boolean(page && canView);

  // NG-749-P4 — optional gated idle (skipped on Save-Data / slow cellular)
  useEffect(() => {
    if (loading || !allowEdit) return;
    return scheduleWikiEditorIdlePrefetch({ canEdit: true, surface: 'mobile' });
  }, [loading, allowEdit]);

  const handleSave = async (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => {
    if (!page || !workspaceId) return;
    const updated = await updateWikiPage(page.id, payload);
    setPage(updated);
    const childBranch = await fetchWikiBranch(workspaceId, { parentId: page.id, limit: 50 });
    setChildren(childBranch.items.map(branchItemToTreeNode));
  };

  const handleExportPdf = useCallback(() => {
    if (!page || exportingPdf) return;
    startPdfExport();
  }, [page, exportingPdf, startPdfExport]);

  const startEdit = () => {
    setMenuOpen(false);
    prefetchWikiEditorOnIntent({ canEdit: true, surface: 'mobile' });
    setEditing(true);
  };

  const handleCreateSubPage = async (title: string) => {
    if (!page || !workspaceId) return;
    try {
      const created = await createWikiPage({
        workspaceId,
        parentPageId: page.id,
        title,
        contentMarkdown: '',
      });
      setCreateOpen(false);
      const childBranch = await fetchWikiBranch(workspaceId, { parentId: page.id, limit: 50 });
      setChildren(childBranch.items.map(branchItemToTreeNode));
      navigate(wikiPagePath(workspaceId, created.id, created.canonicalPath), {
        state: { wikiNav: true, startEditing: true } satisfies WikiNavState,
      });
    } catch (e: unknown) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Create failed' });
    }
  };

  const handleDuplicate = async () => {
    if (!page || !workspaceId || actionBusy) return;
    setActionBusy(true);
    setMenuOpen(false);
    try {
      const created = await duplicateWikiPage(page.id);
      showToast({ variant: 'green', message: 'Page duplicated' });
      navigate(wikiPagePath(workspaceId, created.id, created.canonicalPath), {
        state: { wikiNav: true, startEditing: true } satisfies WikiNavState,
      });
    } catch (e: unknown) {
      showToast({
        variant: 'red',
        message: e instanceof Error ? e.message : 'Duplicate failed',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!page || !workspaceId || actionBusy) return;
    setActionBusy(true);
    try {
      await archiveWikiPage(page.id);
      showToast({ variant: 'yellow', message: 'Wiki page archived', icon: { name: 'Archive' } });
      setArchiveOpen(false);
      handleClose();
    } catch (e: unknown) {
      showToast({
        variant: 'red',
        message: e instanceof Error ? e.message : 'Archive failed',
      });
    } finally {
      setActionBusy(false);
    }
  };

  if (editing && page && workspaceId) {
    return (
      <WikiPageEditor
        page={page}
        tree={tree}
        workspaceId={workspaceId}
        crumbs={crumbs}
        canView
        canEdit
        canManage={canManage}
        presentation="mobile"
        initialMode="edit"
        onNavigate={goToPage}
        onSave={handleSave}
        onExitEdit={() => setEditing(false)}
        onDeletePage={() => undefined}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', background: '#FFFFFF' }}>
      <header style={{ flexShrink: 0, borderBottom: '1px solid #EAECF0', padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#101828', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {page?.title || 'Wiki'}
          </div>
          {parent ? (
            <button
              type="button"
              onClick={() => goToPage(parent.id)}
              style={{ border: 0, background: 'transparent', padding: 0, color: '#667085', fontSize: 12, cursor: 'pointer' }}
            >
              ← {parent.title}
            </button>
          ) : null}
        </div>
        {showActionsMenu ? (
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              style={iconBtnStyle}
              title="More actions"
              aria-label="More actions"
              aria-expanded={menuOpen}
            >
              <MoreVertical size={18} />
            </button>
            {menuOpen ? (
              <>
                <div
                  style={{ position: 'fixed', inset: 0, zIndex: 1000 }}
                  onClick={() => setMenuOpen(false)}
                />
                <div
                  role="menu"
                  style={{
                    ...activityActionsMenuPanelStyle,
                    position: 'absolute',
                    right: 0,
                    top: '100%',
                    marginTop: 8,
                    zIndex: 1001,
                    minWidth: 200,
                  }}
                >
                  {publisher&&allowEdit&&page&&renderVisibility?.(workspaceId,page.id)}
                  <button
                    type="button"
                    role="menuitem"
                    style={activityActionsMenuItemStyle}
                    disabled={exportingPdf}
                    onClick={() => {
                      if (exportingPdf) return;
                      setMenuOpen(false);
                      handleExportPdf();
                    }}
                  >
                    <FileDown size={16} color="#667085" />
                    {exportingPdf ? 'Exporting…' : 'Export PDF'}
                  </button>
                  {allowEdit ? (
                    <button
                      type="button"
                      role="menuitem"
                      style={activityActionsMenuItemStyle}
                      onClick={startEdit}
                      onPointerDown={() =>
                        prefetchWikiEditorOnIntent({ canEdit: true, surface: 'mobile' })
                      }
                    >
                      <PenLine size={16} color="#667085" />
                      Edit page
                    </button>
                  ) : null}
                  {allowEdit ? (
                    <button
                      type="button"
                      role="menuitem"
                      style={activityActionsMenuItemStyle}
                      onClick={() => {
                        setMenuOpen(false);
                        setCreateOpen(true);
                      }}
                    >
                      <FilePlus size={16} color="#667085" />
                      New sub-page
                    </button>
                  ) : null}
                  {allowMove && page && workspaceId ? (
                    <button
                      type="button"
                      role="menuitem"
                      style={activityActionsMenuItemStyle}
                      onClick={() => {
                        setMenuOpen(false);
                        setParentSearchExpanded(false);
                        setMoveTarget({
                          pageId: page.id,
                          pageTitle: page.title,
                          workspaceId,
                        });
                      }}
                    >
                      <FolderInput size={16} color="#667085" />
                      Move
                    </button>
                  ) : null}
                  {allowEdit ? (
                    <button
                      type="button"
                      role="menuitem"
                      style={activityActionsMenuItemStyle}
                      disabled={actionBusy}
                      onClick={() => void handleDuplicate()}
                    >
                      <Copy size={16} color="#667085" />
                      Duplicate
                    </button>
                  ) : null}
                  {allowManage ? (
                    <button
                      type="button"
                      role="menuitem"
                      style={activityActionsMenuItemStyle}
                      onClick={() => {
                        setMenuOpen(false);
                        setArchiveOpen(true);
                      }}
                    >
                      <Archive size={16} color={ARCHIVE_ITEM_COLOR} />
                      <span style={{ color: ARCHIVE_ITEM_COLOR }}>Archive</span>
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          onClick={handleClose}
          style={iconBtnStyle}
          title="Close"
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </header>

      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {error ? <p style={{ color: '#B42318' }}>{error}</p> : null}
        {!loading && !error && !pageId ? <p style={{ color: '#667085' }}>No wiki pages yet.</p> : null}
        {!loading && !error && pageId && !page ? <p style={{ color: '#667085' }}>Page not found.</p> : null}
        {loading ? <NgLoading variant="skeleton" layout="wiki-page" label="Loading wiki…" /> : null}
        {!loading && page ? (
          <div className="mobile-wiki-reader wiki-content">
            <WikiPageMeta page={page} />
            <WikiContentRenderer
              markdown={page.contentMarkdown}
              pageId={page.id}
              childNodes={children}
              attachments={attachments}
              isEditing={false}
              onNavigate={(id) => goToPage(id)}
              onImageClick={(src) => {
                void (async () => {
                  const attachmentId = parseWikiAttachmentIdFromSrc(src);
                  if (attachmentId) {
                    try {
                      const blob = await fetchWikiAttachmentBlob(attachmentId, 'original');
                      setLightboxSrc(URL.createObjectURL(blob));
                      return;
                    } catch {
                      /* fall through */
                    }
                  }
                  setLightboxSrc(src);
                })();
              }}
              onDownloadAttachment={(attachmentId) => {
                const file = attachments.find((item) => item.attachmentId === attachmentId);
                void downloadAttachment(attachmentId, file?.fileName ?? 'attachment');
              }}
              onOpenActivity={(activityId, wsId) => {
                navigate(`/workspaces/${wsId}/activities/${activityId}`);
              }}
            />
            {showChildren ? (
              <section style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
                <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', color: '#667085' }}>CHILD PAGES</p>
                <MobileWikiChildList pages={children} onOpen={(id) => goToPage(id)} />
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
      {lightboxSrc ? (
        <WikiImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      ) : null}
      <WikiExportPdfModal
        open={pdfModalOpen}
        phase={pdfModalPhase}
        pageTitle={page?.title ?? ''}
        errorMessage={pdfErrorMessage}
        onDownload={downloadPdf}
        onClose={closePdfModal}
      />
      <WikiCreatePageModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateSubPage}
        workspaces={workspaces}
        initialWorkspaceId={workspaceId}
      />
      {moveTarget ? (
        <ResponsiveSheet
          open
          placement="bottom"
          title="Move wiki page"
          onClose={() => {
            setParentSearchExpanded(false);
            setMoveTarget(null);
          }}
          maxHeight={parentSearchExpanded ? '98vh' : '94vh'}
          zIndex={1100}
        >
          <MobileWikiMovePanel
            pageId={moveTarget.pageId}
            pageTitle={moveTarget.pageTitle}
            currentWorkspaceId={moveTarget.workspaceId}
            workspaces={workspaces}
            onCancel={() => {
              setParentSearchExpanded(false);
              setMoveTarget(null);
            }}
            onParentSearchExpandChange={setParentSearchExpanded}
            onMoved={(targetWorkspaceId, movedPageId) => {
              const sourceWorkspaceId = moveTarget.workspaceId;
              setParentSearchExpanded(false);
              setMoveTarget(null);
              if (targetWorkspaceId !== sourceWorkspaceId) {
                navigate(wikiPagePath(targetWorkspaceId, movedPageId), { state: { wikiNav: true } });
                return;
              }
              void (async () => {
                const [ancestorItems, childBranch, refreshed] = await Promise.all([
                  fetchWikiPageAncestors(movedPageId),
                  fetchWikiBranch(sourceWorkspaceId, { parentId: movedPageId, limit: 50 }),
                  fetchWikiPage(movedPageId),
                ]);
                setAncestors(ancestorItems);
                setChildren(childBranch.items.map(branchItemToTreeNode));
                if (!isWikiRestrictedAccess(refreshed)) setPage(refreshed);
              })();
            }}
          />
        </ResponsiveSheet>
      ) : null}
      <ConfirmDeleteModal
        isOpen={archiveOpen}
        title="Archive wiki page?"
        message="Archived pages move to the workspace Archive. Child pages in the subtree will also be archived."
        itemLabel={page?.title ?? 'Wiki page'}
        requireTypedConfirm={false}
        confirmButtonLabel={actionBusy ? 'Archiving…' : 'Archive'}
        loading={actionBusy}
        warningBullets={['Child pages in the subtree will also be archived.']}
        onConfirm={() => void handleArchive()}
        onCancel={() => {
          if (actionBusy) return;
          setArchiveOpen(false);
        }}
      />
    </div>
  );
}

const iconBtnStyle: CSSProperties = {
  width: 36,
  height: 36,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 0,
  borderRadius: 999,
  background: 'transparent',
  cursor: 'pointer',
  color: '#344054',
};

