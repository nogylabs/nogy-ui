import { useCallback, useEffect, useRef, useState } from 'react';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import MobileWikiPage from '../components/MobileWikiPage';
import { BookOpen, ChevronLeft, Plus } from 'lucide-react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import { showToast } from '../../../shared/components/toast';
import WikiTree, { WikiSidebarFooterNewPage } from '../components/WikiTree';
import WikiPageEditor from '../components/WikiPageEditor';
import WikiSidebarSearch from '../components/WikiSidebarSearch';
import WikiChangeParentModal from '../components/WikiChangeParentModal';
import WikiCreatePageModal from '../components/WikiCreatePageModal';
import WikiEmptyState from '../components/WikiEmptyState';
import { useWikiTreeExpansion } from '../hooks/useWikiTreeExpansion';
import {
  changeWikiPageParent,
  createWikiPage,
  deleteWikiPage,
  duplicateWikiPage,
  fetchWikiPage,
  fetchWikiTree,
  isWikiRestrictedAccess,
  reorderWikiPages,
  updateWikiPage,
  type WikiPage,
  type WikiRestrictedAccess,
  type WikiTreeNode,
} from '../api/wiki-api';
import {
  buildWikiBreadcrumbs,
  findFirstTreePageId,
  findWikiTreeNode,
  isWikiHomeNode,
} from '../utils/wiki-tree';
import type { WikiTreeMovePlan } from '../lib/wiki-tree-dnd';
import { usePreferences } from '../../../shared/lib/usePreferences';
import '../styles/wiki-shell.css';

type Caps = {
  canViewWiki?: boolean;
  canEditWiki?: boolean;
  canManageWiki?: boolean;
};

export default function WorkspaceWikiPage() {
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const { workspaceId, pageId } = useParams<{ workspaceId: string; pageId?: string }>();
  if (isMobileShell && !pageId) {
    const target = workspaceId ? `/home/wiki?workspaceIds=${encodeURIComponent(workspaceId)}` : '/home/wiki';
    return <Navigate to={target} replace />;
  }
  if (isMobileShell) return <MobileWikiPage />;
  return <DesktopWorkspaceWikiPage />;
}

function DesktopWorkspaceWikiPage() {
  const { workspaceId, pageId } = useParams<{ workspaceId: string; pageId?: string }>();
  const navigate = useNavigate();
  const { preferences, setNamespace } = usePreferences();
  const [tree, setTree] = useState<WikiTreeNode[]>([]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [restrictedPage, setRestrictedPage] = useState<WikiRestrictedAccess | null>(null);
  const [caps, setCaps] = useState<Caps>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [changeParentTarget, setChangeParentTarget] = useState<{
    pageId: string;
    title: string;
    versionNumber: number;
  } | null>(null);
  const [treeCollapsed, setTreeCollapsed] = useState(false);
  const treeCollapsedTouchedRef = useRef(false);

  const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';

  useEffect(() => {
    treeCollapsedTouchedRef.current = false;
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || treeCollapsedTouchedRef.current) return;
    setTreeCollapsed(Boolean(preferences.wikiTree?.byWorkspace?.[workspaceId]?.treeCollapsed));
  }, [workspaceId, preferences.wikiTree]);

  const persistTreeCollapsed = useCallback(
    (next: boolean) => {
      if (!workspaceId) return;
      treeCollapsedTouchedRef.current = true;
      const wikiTree = preferences.wikiTree ?? { version: 1 as const, byWorkspace: {} };
      const currentWorkspacePrefs = wikiTree.byWorkspace[workspaceId] ?? { expandedPageIds: [] };
      void setNamespace(
        'wikiTree',
        {
          version: 1,
          byWorkspace: {
            ...wikiTree.byWorkspace,
            [workspaceId]: {
              ...currentWorkspacePrefs,
              expandedPageIds: currentWorkspacePrefs.expandedPageIds ?? [],
              collapsedPageIds: currentWorkspacePrefs.collapsedPageIds ?? [],
              treeCollapsed: next,
            },
          },
        },
        { source: 'user' },
      );
    },
    [workspaceId, preferences.wikiTree, setNamespace],
  );

  const setPersistedTreeCollapsed = useCallback(
    (next: boolean) => {
      setTreeCollapsed(next);
      persistTreeCollapsed(next);
    },
    [persistTreeCollapsed],
  );

  const loadCaps = useCallback(async () => {
    if (!workspaceId) return;
    const token = localStorage.getItem('token');
    const res = await fetch(`${base()}/api/workspaces/${workspaceId}/capabilities`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (res.ok) setCaps(await res.json());
  }, [workspaceId]);

  const loadTree = useCallback(async () => {
    if (!workspaceId) return [] as WikiTreeNode[];
    const t = await fetchWikiTree(workspaceId);
    setTree(t);
    return t;
  }, [workspaceId]);

  const loadPage = useCallback(async (id: string) => {
    const result = await fetchWikiPage(id);
    if (isWikiRestrictedAccess(result)) {
      setRestrictedPage(result);
      setPage(null);
      return null;
    }
    setRestrictedPage(null);
    setPage(result);
    return result;
  }, []);

  const goToPage = useCallback(
    (id: string) => {
      if (!workspaceId) return;
      navigate(`/workspaces/${workspaceId}/wiki/${id}`);
    },
    [workspaceId, navigate]
  );

  const refresh = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      await loadCaps();
      const t = await loadTree();
      if (pageId) {
        await loadPage(pageId);
      } else {
        setPage(null);
        const first = findFirstTreePageId(t);
        if (first) {
          navigate(`/workspaces/${workspaceId}/wiki/${first}`, { replace: true });
        }
      }
    } catch (e: unknown) {
      setError((e as Error)?.message || 'Failed to load wiki');
    } finally {
      setLoading(false);
    }
  }, [workspaceId, pageId, loadCaps, loadTree, loadPage, navigate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openCreate = (parentPageId: string | null) => {
    setCreateParentId(parentPageId);
    setCreateOpen(true);
  };

  const handleCreate = async (title: string) => {
    if (!workspaceId) return;
    try {
      const created = await createWikiPage({
        workspaceId,
        parentPageId: createParentId,
        title,
        contentMarkdown: '',
      });
      setCreateOpen(false);
      await loadTree();
      goToPage(created.id);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Create failed' });
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const created = await duplicateWikiPage(id);
      await loadTree();
      goToPage(created.id);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Duplicate failed' });
    }
  };

  const requestDelete = (id: string, title: string) => {
    setDeleteTarget({ id, title });
  };

  const requestChangeParent = useCallback(
    (targetPageId: string) => {
      const node = findWikiTreeNode(tree, targetPageId);
      if (!node || isWikiHomeNode(node)) return;
      setChangeParentTarget({
        pageId: node.id,
        title: node.title,
        versionNumber: node.versionNumber,
      });
    },
    [tree]
  );

  const handleWikiTreeMove = useCallback(
    async (plan: WikiTreeMovePlan) => {
      if (!workspaceId) return;
      try {
        let parentChanged = false;
        if (plan.reparent) {
          await changeWikiPageParent(plan.reparent.pageId, {
            lastKnownVersionNumber: plan.reparent.versionNumber,
            parentPageId: plan.reparent.parentPageId,
          });
          parentChanged = true;
        }
        if (plan.reorder.length > 0) {
          await reorderWikiPages(workspaceId, plan.reorder);
        }
        await loadTree();
        if (pageId && plan.reorder.some((item) => item.id === pageId)) {
          await loadPage(pageId);
        }
        if (parentChanged) {
          showToast({ variant: 'blue', message: 'Wiki page parent changed', icon: { name: 'BookOpen' } });
        }
      } catch (e: unknown) {
        showToast({ variant: 'red', message: (e as Error)?.message || 'Move failed' });
      }
    },
    [workspaceId, loadTree, loadPage, pageId]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteWikiPage(deleteTarget.id);
      setDeleteTarget(null);
      await loadTree();
      if (pageId === deleteTarget.id && workspaceId) {
        navigate(`/workspaces/${workspaceId}/wiki`);
        setPage(null);
      }
      showToast({ variant: 'yellow', message: 'Wiki page archived', icon: { name: 'Archive' } });
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Delete failed' });
    } finally {
      setDeleting(false);
    }
  };

  const handleSave = async (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => {
    if (!page) return;
    const updated = await updateWikiPage(page.id, payload);
    setPage(updated);
    await loadTree();
  };

  const crumbs = pageId ? buildWikiBreadcrumbs(tree, pageId) : [];
  const { isExpanded, toggleExpanded } = useWikiTreeExpansion(workspaceId ?? '', tree, pageId);

  if (!workspaceId) {
    return <p>Select a workspace.</p>;
  }

  if (restrictedPage) {
    return (
      <ArchivedElementRestrictedView
        kind="wiki"
        elementLabel={`${restrictedPage.key} - ${restrictedPage.title}`}
        workspaceId={restrictedPage.workspaceId}
        archivedAt={restrictedPage.archivedAt}
        archivedBy={restrictedPage.archivedBy}
      />
    );
  }

  return (
    <div className={`wiki-shell${treeCollapsed ? ' is-tree-collapsed' : ''}`}>
      <aside className="wiki-sidebar">
        <div className="wiki-sidebar-header">
          <div className="wiki-sidebar-title-row">
            <BookOpen size={16} className="wiki-sidebar-book-icon" />
            <span>Wiki</span>
            {caps.canEditWiki && (
              <button
                type="button"
                className="wiki-sidebar-icon-btn"
                title="New page"
                onClick={() => openCreate(null)}
              >
                <Plus size={14} />
              </button>
            )}
            <button
              type="button"
              className="wiki-tree-collapse-btn"
              title="Collapse page tree"
              aria-label="Collapse page tree"
              onClick={() => setPersistedTreeCollapsed(true)}
            >
              <ChevronLeft size={16} />
            </button>
          </div>
          <WikiSidebarSearch workspaceId={workspaceId} onSelectPage={goToPage} />
        </div>
        <div className="wiki-sidebar-tree">
          {!loading && (
            <WikiTree
              nodes={tree}
              selectedPageId={pageId}
              canEdit={!!caps.canEditWiki}
              canManage={!!caps.canManageWiki}
              isExpanded={isExpanded}
              onToggleExpand={toggleExpanded}
              onSelect={goToPage}
              onCreateChild={openCreate}
              onChangeParent={caps.canManageWiki ? requestChangeParent : undefined}
              onWikiTreeMove={caps.canManageWiki ? handleWikiTreeMove : undefined}
              onRejectMessage={(message) => showToast({ variant: 'yellow', message })}
              onDuplicate={handleDuplicate}
              onDelete={requestDelete}
            />
          )}
        </div>
        <div className="wiki-sidebar-footer">
          <WikiSidebarFooterNewPage canEdit={!!caps.canEditWiki} onCreate={() => openCreate(null)} />
        </div>
      </aside>

      <div className="wiki-main">
        {treeCollapsed && (
          <button
            type="button"
            className="wiki-tree-expand-tab"
            title="Expand page tree"
            aria-label="Expand page tree"
            onClick={() => setPersistedTreeCollapsed(false)}
          >
            <ChevronLeft size={16} style={{ transform: 'rotate(180deg)' }} />
          </button>
        )}
        {loading && <p style={{ padding: 20 }}>Loading wiki…</p>}
        {error && <p style={{ padding: 20, color: '#B42318' }}>{error}</p>}
        {!loading && !error && !pageId && <WikiEmptyState />}
        {!loading && !error && pageId && !page && <p style={{ padding: 20 }}>Page not found.</p>}
        {!loading && !error && page && (
          <WikiPageEditor
            page={page}
            tree={tree}
            workspaceId={workspaceId}
            canView={!!caps.canViewWiki}
            canEdit={!!caps.canEditWiki && !page.archivedAt}
            canManage={!!caps.canManageWiki && !page.archivedAt}
            crumbs={crumbs}
            onNavigate={goToPage}
            onSave={handleSave}
            onDeletePage={() => requestDelete(page.id, page.title)}
            onNewSubPage={openCreate}
            onDuplicate={handleDuplicate}
            onChangeParent={
              caps.canManageWiki && page && !isWikiHomeNode(page)
                ? () => requestChangeParent(page.id)
                : undefined
            }
          />
        )}
      </div>

      <WikiCreatePageModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreate}
      />

      {changeParentTarget && workspaceId ? (
        <WikiChangeParentModal
          open
          workspaceId={workspaceId}
          pageId={changeParentTarget.pageId}
          pageTitle={changeParentTarget.title}
          tree={tree}
          onClose={() => setChangeParentTarget(null)}
          onConfirm={async (parentPageId) => {
            await changeWikiPageParent(changeParentTarget.pageId, {
              lastKnownVersionNumber: changeParentTarget.versionNumber,
              parentPageId,
            });
            setChangeParentTarget(null);
            await loadTree();
            if (pageId === changeParentTarget.pageId) {
              await loadPage(changeParentTarget.pageId);
            }
            showToast({ variant: 'blue', message: 'Wiki page parent changed', icon: { name: 'BookOpen' } });
          }}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        title="Archive wiki page?"
        requireTypedConfirm={false}
        message={
          <>
            This will archive <strong>{deleteTarget?.title}</strong> and all child pages.
            You can restore them from the workspace Archive.
          </>
        }
        itemLabel={deleteTarget?.title ?? ''}
        warningBullets={['Child pages in the subtree will also be archived.']}
        confirmButtonLabel={deleting ? 'Archiving…' : 'Archive'}
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
