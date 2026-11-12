import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, FileDown, MoreHorizontal, Pen } from 'lucide-react';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import { NgLoading } from '../../../shared/loading';
import { showToast } from '../../../shared/components/toast';
import {
  prefetchWikiEditorOnIntent,
  scheduleWikiEditorIdlePrefetch,
} from '../prefetch/wiki-prefetch';
import {
  branchItemToTreeNode,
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
import { useWikiExportPdfModal } from '../hooks/useWikiExportPdfModal';
import WikiExportPdfModal from './WikiExportPdfModal';
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';
import { isWikiHomeNode, WIKI_HOME_TITLE } from '../utils/wiki-tree';
import { wikiPagePath } from '../utils/wiki-page-path';
import '../styles/wiki-content.css';
import '../styles/wiki-shell.css';

type WikiNavState = {
  wikiNav?: boolean;
  startEditing?: boolean;
};

function hasChildPagesMacro(markdown: string): boolean {
  return /\{\{\s*child-pages\b/.test(markdown);
}

export default function MobileWikiPage() {
  const { workspaceId, pageId } = useParams<{ workspaceId: string; pageId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state ?? {}) as WikiNavState;
  const [children, setChildren] = useState<WikiTreeNode[]>([]);
  const [ancestors, setAncestors] = useState<WikiNavAncestorItem[]>([]);
  const [homeId, setHomeId] = useState<string | null>(null);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [restricted, setRestricted] = useState<WikiRestrictedAccess | null>(null);
  const [canView, setCanView] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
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

  const home = useMemo(
    () => (homeId ? ({ id: homeId, title: WIKI_HOME_TITLE } as WikiTreeNode) : null),
    [homeId],
  );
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
    navigate(wikiPagePath(workspaceId, id), {
      state: { wikiNav: true } satisfies WikiNavState,
    });
  }, [navigate, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoading(true);
    setPage(null);
    setError(null);
    setRestricted(null);
    setEditing(false);
    setCanEdit(false);
    void (async () => {
      try {
        const token = localStorage.getItem('token');
        const base = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
        const [rootBranch, capsRes] = await Promise.all([
          fetchWikiBranch(workspaceId, { parentId: 'root', limit: 50 }),
          fetch(`${base}/api/workspaces/${workspaceId}/capabilities`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            credentials: 'include',
          }),
        ]);
        if (cancelled) return;
        const homeItem = rootBranch.items.find((item) => item.title === WIKI_HOME_TITLE);
        setHomeId(homeItem?.id ?? rootBranch.items[0]?.id ?? null);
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

  const handleBack = () => {
    if (editing) {
      setEditing(false);
      return;
    }
    if (navState.wikiNav) {
      navigate(-1);
      return;
    }
    if (workspaceId && page?.parentPageId) {
      navigate(wikiPagePath(workspaceId, page.parentPageId));
      return;
    }
    if (workspaceId && home && page && !isWikiHomeNode(page)) {
      navigate(wikiPagePath(workspaceId, home.id));
      return;
    }
    if (workspaceId) navigate(knowledgeFeedHref('wiki', workspaceId));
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

  if (editing && page && workspaceId) {
    return (
      <WikiPageEditor
        page={page}
        tree={tree}
        workspaceId={workspaceId}
        crumbs={crumbs}
        canView
        canEdit
        canManage={false}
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
        <button type="button" aria-label="Back" onClick={handleBack} style={iconBtnStyle}>
          <ChevronLeft size={20} />
        </button>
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
        {page && canView ? (
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              style={iconBtnStyle}
              title="Page actions"
              aria-label="Page actions"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={18} />
            </button>
            {menuOpen ? (
              <>
                <div className="wiki-dropdown-backdrop" onClick={() => setMenuOpen(false)} />
                <div
                  className="wiki-dropdown"
                  style={{ position: 'absolute', right: 0, top: '100%', zIndex: 30 }}
                >
                  <button
                    type="button"
                    className="wiki-dropdown-item"
                    disabled={exportingPdf}
                    onClick={() => {
                      if (exportingPdf) return;
                      setMenuOpen(false);
                      handleExportPdf();
                    }}
                  >
                    <FileDown size={16} />
                    {exportingPdf ? 'Exporting…' : 'Export to PDF'}
                  </button>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
        {allowEdit ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            onPointerDown={() => prefetchWikiEditorOnIntent({ canEdit: true, surface: 'mobile' })}
            onFocus={() => prefetchWikiEditorOnIntent({ canEdit: true, surface: 'mobile' })}
            style={editPenStyle}
            title="Edit"
            aria-label="Edit"
          >
            <Pen size={14} />
          </button>
        ) : null}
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

const editPenStyle: CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  flexShrink: 0,
};

