import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import useMediaQuery from '../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../shared/lib/viewportBreakpoints';
import MobileWikiPage from '../components/MobileWikiPage';
import { BookOpen, ChevronLeft, Plus } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import { showToast } from '../../../shared/components/toast';
import WikiTree, { WikiSidebarFooterNewPage } from '../components/WikiTree';
import WikiPageEditor from '../components/WikiPageEditor';
import WikiSidebarSearch from '../components/WikiSidebarSearch';
import WikiChangeParentModal from '../components/WikiChangeParentModal';
import WikiMoveModal from '../components/WikiMoveModal';
import WikiCreatePageModal from '../components/WikiCreatePageModal';
import WikiEmptyState from '../components/WikiEmptyState';
import WikiSidebarResizeHandle from '../components/WikiSidebarResizeHandle';
import { useWikiTreeExpansion } from '../hooks/useWikiTreeExpansion';
import { useWikiNavigation } from '../hooks/useWikiNavigation';
import {
  WIKI_SIDEBAR_WIDTH_DEFAULT,
  clampWikiSidebarWidth,
  parseWikiSidebarWidth,
} from '../lib/wiki-sidebar-width';
import {
  changeWikiPageParent,
  moveWikiPage,
  createWikiPage,
  deleteWikiPage,
  duplicateWikiPage,
  fetchWikiPage,
  isWikiRestrictedAccess,
  reorderWikiPages,
  updateWikiPage,
  type WikiPage,
  type WikiRestrictedAccess,
} from '../api/wiki-api';
import {
  buildWikiBreadcrumbs,
  findWikiTreeNode,
  isWikiHomeNode,
} from '../utils/wiki-tree';
import type { WikiTreeMovePlan } from '../lib/wiki-tree-dnd';
import { usePreferences } from '../../../shared/lib/usePreferences';
import '../styles/wiki-shell.css';
import type { WikiTreeNode } from '../api/wiki-api';
import { wikiPagePath } from '../utils/wiki-page-path';
import { scheduleWikiEditorIdlePrefetch } from '../prefetch/wiki-prefetch';
import { NgLoading } from '../../../shared/loading';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import type { WorkspaceCapabilities } from '../../../shared/capabilities/workspace-capabilities.types';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';
import { getRuntimeApiBase } from '../../../shared/lib/runtime-api-base';
import { useResolvedWorkspaceRoute, useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

/** Parent id if found in loaded tree; `null` = root child; `undefined` = not loaded. */
function findParentId(nodes: WikiTreeNode[], targetId: string): string | null | undefined {
  const walk = (list: WikiTreeNode[], parent: string | null): string | null | undefined => {
    for (const node of list) {
      if (node.id === targetId) return parent;
      const hit = walk(node.children, node.id);
      if (hit !== undefined) return hit;
    }
    return undefined;
  };
  return walk(nodes, null);
}

type PublicationProps = { renderVisibility?: (workspaceId:string,pageId:string)=>React.ReactNode };
export default function WorkspaceWikiPage(props:PublicationProps) {
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const { workspaceId, pageId } = useWorkspaceRouteIds();
  const pending = useResolvedWorkspaceRoute()?.contentReady === false;
  if (isMobileShell && pending) return <NgLoading variant="skeleton" layout="wiki-page" label="Loading wiki…" />;
  if (isMobileShell && !pageId) {
    const target = workspaceId ? `/home/wiki?workspaceIds=${encodeURIComponent(workspaceId)}` : '/home/wiki';
    return <Navigate to={target} replace />;
  }
  if (isMobileShell) return <MobileWikiPage {...props} />;
  return <DesktopWorkspaceWikiPage {...props} />;
}

function DesktopWorkspaceWikiPage({renderVisibility}:PublicationProps) {
  const { workspaceId, pageId, workspacePath } = useWorkspaceRouteIds();
  const { key: locationKey } = useLocation();
  const pending = useResolvedWorkspaceRoute()?.contentReady === false;
  const navigate = useNavigate();
  const { preferences, setNamespace } = usePreferences();
  const {
    tree,
    loading: navLoading,
    refreshing: navRefreshing,
    error: navError,
    ancestorPathIds,
    ensureChildrenLoaded,
    invalidateAffectedParents,
    applyOptimisticTreeMove,
    schedulePrefetch,
    cancelPrefetch,
    firstRootId,
  } = useWikiNavigation(workspaceId, pageId);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [restrictedPage, setRestrictedPage] = useState<WikiRestrictedAccess | null>(null);
  const { caps: workspaceCaps } = useWorkspaceCapabilities(workspaceId);
  const caps: WorkspaceCapabilities = workspaceCaps ?? {
    canAccessWorkspaceSettings: false,
    canConfigureWorkspace: false,
    canManageBoards: false,
  };
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createParentId, setCreateParentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [changeParentTarget, setChangeParentTarget] = useState<{
    pageId: string;
    title: string;
    versionNumber: number;
  } | null>(null);
  const [moveTarget, setMoveTarget] = useState<{ pageId: string; title: string } | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSelectorOption[]>([]);
  const [treeCollapsed, setTreeCollapsed] = useState(false);
  const treeCollapsedTouchedRef = useRef(false);
  const redirectedRootKey = useRef<string | null>(null);
  const sidebarWidthTouchedRef = useRef(false);
  const [sidebarWidthPx, setSidebarWidthPx] = useState(WIKI_SIDEBAR_WIDTH_DEFAULT);

  // NG-748 / NGB-097: body must not wait on wiki tree (navLoading). Tree and content load independently.
  const contentLoading = pending || pageLoading;
  const error = navError || pageError;

  const base = () => getRuntimeApiBase();

  // NG-749-P4 — desktop idle Editor prefetch after interactive when editing permitted
  useEffect(() => {
    if (pageLoading || !page || page.archivedAt || !caps.canEditWiki) return;
    return scheduleWikiEditorIdlePrefetch({ canEdit: true, surface: 'desktop' });
  }, [pageLoading, page, caps.canEditWiki]);

  useEffect(() => {
    treeCollapsedTouchedRef.current = false;
    sidebarWidthTouchedRef.current = false;
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || treeCollapsedTouchedRef.current) return;
    setTreeCollapsed(Boolean(preferences.wikiTree?.byWorkspace?.[workspaceId]?.treeCollapsed));
  }, [workspaceId, preferences.wikiTree]);

  useEffect(() => {
    if (!workspaceId || sidebarWidthTouchedRef.current) return;
    setSidebarWidthPx(
      parseWikiSidebarWidth(preferences.wikiTree?.byWorkspace?.[workspaceId]?.sidebarWidthPx)
    );
  }, [workspaceId, preferences.wikiTree]);

  const patchWikiTreeWorkspace = useCallback(
    (patch: Record<string, unknown>) => {
      if (!workspaceId) return;
      const wikiTree = preferences.wikiTree ?? { version: 1 as const, byWorkspace: {} };
      const current = wikiTree.byWorkspace[workspaceId] ?? { expandedPageIds: [] };
      void setNamespace(
        'wikiTree',
        {
          version: 1,
          byWorkspace: {
            ...wikiTree.byWorkspace,
            [workspaceId]: {
              ...current,
              expandedPageIds: current.expandedPageIds ?? [],
              collapsedPageIds: current.collapsedPageIds ?? [],
              ...patch,
            },
          },
        },
        { source: 'user' },
      );
    },
    [workspaceId, preferences.wikiTree, setNamespace],
  );

  const persistTreeCollapsed = useCallback(
    (next: boolean) => {
      if (!workspaceId) return;
      treeCollapsedTouchedRef.current = true;
      patchWikiTreeWorkspace({ treeCollapsed: next });
    },
    [workspaceId, patchWikiTreeWorkspace],
  );

  const commitSidebarWidth = useCallback(
    (px: number) => {
      if (!workspaceId) return;
      const next = clampWikiSidebarWidth(px);
      sidebarWidthTouchedRef.current = true;
      setSidebarWidthPx(next);
      patchWikiTreeWorkspace({ sidebarWidthPx: next });
    },
    [workspaceId, patchWikiTreeWorkspace],
  );

  const setPersistedTreeCollapsed = useCallback(
    (next: boolean) => {
      setTreeCollapsed(next);
      persistTreeCollapsed(next);
    },
    [persistTreeCollapsed],
  );

  const selectedPage = useRef(pageId);
  useLayoutEffect(() => {
    selectedPage.current = pageId;
    setPage(null);
    setRestrictedPage(null);
    setPageError(null);
    setPageLoading(Boolean(pageId));
  }, [pageId]);

  const loadPage = useCallback(async (id: string, signal?: AbortSignal) => {
    const result = await fetchWikiPage(id);
    if (signal?.aborted || selectedPage.current !== id) return null;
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
    (id: string, canonicalPath?: string) => {
      if (!workspaceId) return;
      cancelPrefetch();
      navigate(wikiPagePath(workspaceId, id, canonicalPath ?? findWikiTreeNode(tree, id)?.canonicalPath));
    },
    [workspaceId, navigate, cancelPrefetch, tree]
  );

  useEffect(() => {
    if (!workspaceId || !pageId) return;
    const controller = new AbortController();
    void loadPage(pageId, controller.signal)
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setPageError((e as Error)?.message || 'Failed to load wiki');
      })
      .finally(() => {
        if (!controller.signal.aborted) setPageLoading(false);
      });
    return () => controller.abort();
  }, [workspaceId, pageId, loadPage]);

  // NG-773-P6 — remember last opened page for cross-browser restore.
  useEffect(() => {
    if (!workspaceId || !pageId || !page || page.id !== pageId) return;
    const current = preferences.wikiTree?.byWorkspace?.[workspaceId];
    if (current?.lastOpenedPageId === pageId) return;
    patchWikiTreeWorkspace({ lastOpenedPageId: pageId });
  }, [workspaceId, pageId, page, preferences.wikiTree, patchWikiTreeWorkspace]);

  useEffect(() => {
    // Another click on Wiki can cancel the previous page lookup before pageId resolves.
    if (pending || pageId || navLoading || !firstRootId || !workspaceId || redirectedRootKey.current === locationKey) return;
    redirectedRootKey.current = locationKey;
    const lastId = preferences.wikiTree?.byWorkspace?.[workspaceId]?.lastOpenedPageId;
    const target =
      lastId && (!tree.length || Boolean(findWikiTreeNode(tree, lastId))) ? lastId : firstRootId;
    navigate(wikiPagePath(workspaceId, target, findWikiTreeNode(tree, target)?.canonicalPath), { replace: true });
  }, [
    locationKey,
    pageId,
    pending,
    navLoading,
    firstRootId,
    workspaceId,
    navigate,
    preferences.wikiTree,
    tree,
  ]);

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
      await invalidateAffectedParents([createParentId]);
      goToPage(created.id, created.canonicalPath);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Create failed' });
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const parent = findParentId(tree, id);
      const created = await duplicateWikiPage(id);
      await invalidateAffectedParents([parent === undefined ? null : parent]);
      goToPage(created.id, created.canonicalPath);
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Duplicate failed' });
    }
  };

  const requestDelete = (id: string, title: string) => {
    setDeleteTarget({ id, title });
  };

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

  const requestMove = useCallback(
    (targetPageId: string) => {
      const node = findWikiTreeNode(tree, targetPageId);
      if (node) {
        if (isWikiHomeNode(node)) return;
        setMoveTarget({ pageId: node.id, title: node.title });
        return;
      }
      if (page && page.id === targetPageId && !isWikiHomeNode(page)) {
        setMoveTarget({ pageId: page.id, title: page.title });
      }
    },
    [tree, page],
  );

  const requestChangeParent = useCallback(
    (targetPageId: string) => {
      const node = findWikiTreeNode(tree, targetPageId);
      if (node) {
        if (isWikiHomeNode(node)) return;
        setChangeParentTarget({
          pageId: node.id,
          title: node.title,
          versionNumber: node.versionNumber,
        });
        return;
      }
      if (page && page.id === targetPageId && !isWikiHomeNode(page)) {
        setChangeParentTarget({
          pageId: page.id,
          title: page.title,
          versionNumber: page.versionNumber,
        });
      }
    },
    [tree, page]
  );

  const handleWikiTreeMove = useCallback(
    async (plan: WikiTreeMovePlan) => {
      if (!workspaceId) return;
      const parentsToInvalidate: Array<string | null> = [];
      const movedPageId = plan.reparent?.pageId ?? plan.reorder[0]?.id;
      const treeOldParent =
        movedPageId !== undefined ? findParentId(tree, movedPageId) : undefined;
      if (treeOldParent !== undefined) parentsToInvalidate.push(treeOldParent);

      const toParentId =
        plan.reparent?.parentPageId ??
        plan.reorder.find((r) => r.id === movedPageId)?.parentPageId ??
        treeOldParent ??
        null;
      parentsToInvalidate.push(toParentId);

      const orderedSiblingIds =
        plan.reorder.length > 0
          ? [...plan.reorder].sort((a, b) => a.sortOrder - b.sortOrder).map((r) => r.id)
          : undefined;

      // NGB-074: move the node in local tree first — no full-branch refetch.
      if (movedPageId) {
        applyOptimisticTreeMove({
          pageId: movedPageId,
          fromParentId: treeOldParent,
          toParentId,
          orderedSiblingIds,
        });
      }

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
        if (pageId && (plan.reparent?.pageId === pageId || plan.reorder.some((item) => item.id === pageId))) {
          await loadPage(pageId);
        }
        if (parentChanged) {
          showToast({ variant: 'blue', message: 'Wiki page parent changed', icon: { name: 'BookOpen' } });
        }
      } catch (e: unknown) {
        await invalidateAffectedParents(parentsToInvalidate);
        showToast({ variant: 'red', message: (e as Error)?.message || 'Move failed' });
      }
    },
    [workspaceId, tree, applyOptimisticTreeMove, invalidateAffectedParents, loadPage, pageId]
  );

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const parentId = findParentId(tree, deleteTarget.id);
      await deleteWikiPage(deleteTarget.id);
      setDeleteTarget(null);
      await invalidateAffectedParents([parentId === undefined ? null : parentId]);
      if (pageId === deleteTarget.id && workspaceId) {
        navigate(`${workspacePath}/wiki`);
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
    if (selectedPage.current === page.id) setPage(updated);
    await invalidateAffectedParents([page.parentPageId]);
  };

  const crumbsFromTree = pageId ? buildWikiBreadcrumbs(tree, pageId) : [];
  const crumbs =
    crumbsFromTree.length > 0
      ? crumbsFromTree
      : ancestorPathIds.length > 0 && page
        ? [
            ...ancestorPathIds.slice(0, -1).map((id) => {
              const n = findWikiTreeNode(tree, id);
              return { id, title: n?.title ?? '…' };
            }),
            { id: page.id, title: page.title },
          ]
        : [];

  const onExpandRequest = useCallback(
    (id: string) => {
      void ensureChildrenLoaded(id);
    },
    [ensureChildrenLoaded],
  );

  const { isExpanded, toggleExpanded } = useWikiTreeExpansion(workspaceId ?? '', tree, pageId, {
    lazy: true,
    ancestorPathIds,
    onExpandRequest,
  });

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
    <div
      className={`wiki-shell${treeCollapsed ? ' is-tree-collapsed' : ''}`}
      style={{ ['--wiki-sidebar-width' as string]: `${sidebarWidthPx}px` }}
    >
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
          {navRefreshing ? (
            <div className="wiki-tree-refreshing" aria-live="polite">
              Updating tree…
            </div>
          ) : null}
        </div>
        <div className="wiki-sidebar-tree">
          {navLoading && tree.length === 0 ? (
            <NgLoading variant="skeleton" layout="wiki-tree" label="Loading tree…" />
          ) : (
            <WikiTree
              nodes={tree}
              selectedPageId={pageId}
              canEdit={!!caps.canEditWiki}
              canManage={!!caps.canManageWiki}
              isExpanded={isExpanded}
              onToggleExpand={toggleExpanded}
              onSelect={cancelPrefetch}
              onCreateChild={openCreate}
              onChangeParent={caps.canManageWiki ? requestChangeParent : undefined}
              onMove={caps.canManageWiki ? requestMove : undefined}
              onWikiTreeMove={caps.canManageWiki ? handleWikiTreeMove : undefined}
              onRejectMessage={(message) => showToast({ variant: 'yellow', message })}
              onDuplicate={handleDuplicate}
              onDelete={requestDelete}
              onPrefetchIntent={schedulePrefetch}
            />
          )}
        </div>
        <div className="wiki-sidebar-footer">
          <WikiSidebarFooterNewPage canEdit={!!caps.canEditWiki} onCreate={() => openCreate(null)} />
        </div>
        {!treeCollapsed ? (
          <WikiSidebarResizeHandle
            widthPx={sidebarWidthPx}
            onWidthChange={setSidebarWidthPx}
            onWidthCommit={commitSidebarWidth}
          />
        ) : null}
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
        {contentLoading ? (
          <NgLoading variant="skeleton" layout="wiki-page" label="Loading wiki…" />
        ) : null}
        {error && <p style={{ padding: 20, color: '#B42318' }}>{error}</p>}
        {!contentLoading && !error && !pageId && <WikiEmptyState />}
        {!contentLoading && !error && pageId && !page && <p style={{ padding: 20 }}>Page not found.</p>}
        {!contentLoading && !error && page && (
          <WikiPageEditor
            visibilityAction={workspaceId && caps.canEditWiki && (workspaceCaps?.workspaceType==='DOCUMENTATION'||workspaceCaps?.workspaceType==='SERVICE_DESK') && !page.archivedAt && !isWikiHomeNode(page) ? renderVisibility?.(workspaceId,page.id) : null}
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
            onMove={
              caps.canManageWiki && page && !isWikiHomeNode(page)
                ? () => requestMove(page.id)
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
            const oldParent = findParentId(tree, changeParentTarget.pageId);
            await changeWikiPageParent(changeParentTarget.pageId, {
              lastKnownVersionNumber: changeParentTarget.versionNumber,
              parentPageId,
            });
            setChangeParentTarget(null);
            await invalidateAffectedParents([
              oldParent === undefined ? null : oldParent,
              parentPageId,
            ]);
            if (pageId === changeParentTarget.pageId) {
              await loadPage(changeParentTarget.pageId);
            }
            showToast({ variant: 'blue', message: 'Wiki page parent changed', icon: { name: 'BookOpen' } });
          }}
        />
      ) : null}

      {moveTarget && workspaceId ? (
        <WikiMoveModal
          open
          pageId={moveTarget.pageId}
          pageTitle={moveTarget.title}
          currentWorkspaceId={workspaceId}
          workspaces={workspaces}
          onClose={() => setMoveTarget(null)}
          onConfirm={async (targetWorkspaceId, parentPageId) => {
            const oldParent = findParentId(tree, moveTarget.pageId);
            const moved = await moveWikiPage(moveTarget.pageId, {
              targetWorkspaceId,
              parentPageId,
            });
            const movedId = moveTarget.pageId;
            setMoveTarget(null);
            if (moved.workspaceId !== workspaceId) {
              navigate(wikiPagePath(moved.workspaceId, moved.id, moved.canonicalPath), { state: { wikiNav: true } });
              showToast({ variant: 'blue', message: 'Wiki page moved', icon: { name: 'BookOpen' } });
              return;
            }
            await invalidateAffectedParents([
              oldParent === undefined ? null : oldParent,
              parentPageId,
            ]);
            if (pageId === movedId) {
              await loadPage(movedId);
            }
            showToast({ variant: 'blue', message: 'Wiki page moved', icon: { name: 'BookOpen' } });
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
