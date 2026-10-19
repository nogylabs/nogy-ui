import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Pen } from 'lucide-react';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import {
  fetchWikiPage,
  fetchWikiTree,
  updateWikiPage,
  isWikiRestrictedAccess,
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
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';
import {
  buildWikiBreadcrumbs,
  findChildNodes,
  findWikiHomePage,
  findWikiTreeNode,
  isWikiHomeNode,
} from '../utils/wiki-tree';
import '../styles/wiki-content.css';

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
  const [tree, setTree] = useState<WikiTreeNode[]>([]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [restricted, setRestricted] = useState<WikiRestrictedAccess | null>(null);
  const [canView, setCanView] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const { attachments, downloadAttachment } = useWikiAttachments(page?.id);

  const home = useMemo(() => findWikiHomePage(tree), [tree]);
  const children = useMemo(
    () => (page ? findChildNodes(tree, page.id) : []),
    [tree, page],
  );
  const parent = useMemo(() => {
    if (!page?.parentPageId) return null;
    return findWikiTreeNode(tree, page.parentPageId);
  }, [page, tree]);

  const goToPage = useCallback((id: string) => {
    if (!workspaceId) return;
    navigate(`/workspaces/${workspaceId}/wiki/${id}`, {
      state: { wikiNav: true } satisfies WikiNavState,
    });
  }, [navigate, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setRestricted(null);
    setEditing(false);
    setCanEdit(false);
    void (async () => {
      try {
        const token = localStorage.getItem('token');
        const base = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
        const [nextTree, capsRes] = await Promise.all([
          fetchWikiTree(workspaceId),
          fetch(`${base}/api/workspaces/${workspaceId}/capabilities`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            credentials: 'include',
          }),
        ]);
        if (cancelled) return;
        setTree(nextTree);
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
        const result = await fetchWikiPage(pageId);
        if (cancelled) return;
        if (isWikiRestrictedAccess(result)) {
          setRestricted(result);
          setPage(null);
        } else {
          setPage(result);
          if (canEditPage && (location.state as WikiNavState | null)?.startEditing) setEditing(true);
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load wiki');
      } finally {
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
      navigate(`/workspaces/${workspaceId}/wiki/${page.parentPageId}`);
      return;
    }
    if (workspaceId && home && page && !isWikiHomeNode(page)) {
      navigate(`/workspaces/${workspaceId}/wiki/${home.id}`);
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

  const handleSave = async (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => {
    if (!page || !workspaceId) return;
    const updated = await updateWikiPage(page.id, payload);
    setPage(updated);
    setTree(await fetchWikiTree(workspaceId));
  };

  if (editing && page && workspaceId) {
    return (
      <WikiPageEditor
        page={page}
        tree={tree}
        workspaceId={workspaceId}
        crumbs={buildWikiBreadcrumbs(tree, page.id)}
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
        {allowEdit ? (
          <button type="button" onClick={() => setEditing(true)} style={editPenStyle} title="Edit" aria-label="Edit">
            <Pen size={14} />
          </button>
        ) : null}
      </header>

      <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
        {loading ? <p style={{ color: '#667085' }}>Loading wiki…</p> : null}
        {error ? <p style={{ color: '#B42318' }}>{error}</p> : null}
        {!loading && !error && !pageId ? <p style={{ color: '#667085' }}>No wiki pages yet.</p> : null}
        {!loading && !error && pageId && !page ? <p style={{ color: '#667085' }}>Page not found.</p> : null}
        {page ? (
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

