import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import WikiTree from '../components/WikiTree';
import WikiPageEditor from '../components/WikiPageEditor';
import {
  createWikiPage,
  deleteWikiPage,
  fetchWikiPage,
  fetchWikiTree,
  updateWikiPage,
  type WikiPage,
  type WikiTreeNode,
} from '../api/wiki-api';

type Caps = {
  canViewWiki?: boolean;
  canEditWiki?: boolean;
  canManageWiki?: boolean;
};

export default function WorkspaceWikiPage() {
  const { workspaceId, pageId } = useParams<{ workspaceId: string; pageId?: string }>();
  const navigate = useNavigate();
  const [tree, setTree] = useState<WikiTreeNode[]>([]);
  const [page, setPage] = useState<WikiPage | null>(null);
  const [caps, setCaps] = useState<Caps>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const base = () => (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';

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
    if (!workspaceId) return;
    const t = await fetchWikiTree(workspaceId);
    setTree(t);
  }, [workspaceId]);

  const loadPage = useCallback(
    async (id: string) => {
      const p = await fetchWikiPage(id);
      setPage(p);
    },
    []
  );

  const refresh = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    setError(null);
    try {
      await loadCaps();
      await loadTree();
      if (pageId) {
        await loadPage(pageId);
      } else {
        setPage(null);
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load wiki');
    } finally {
      setLoading(false);
    }
  }, [workspaceId, pageId, loadCaps, loadTree, loadPage]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const goToPage = (id: string) => {
    if (!workspaceId) return;
    navigate(`/workspaces/${workspaceId}/wiki/${id}`);
  };

  const handleCreate = async (parentPageId: string | null) => {
    if (!workspaceId) return;
    const title = window.prompt('Page title');
    if (!title?.trim()) return;
    try {
      const created = await createWikiPage({
        workspaceId,
        parentPageId,
        title: title.trim(),
        contentMarkdown: `# ${title.trim()}\n\n`,
      });
      await loadTree();
      goToPage(created.id);
    } catch (e: any) {
      alert(e?.message || 'Create failed');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this page and all child pages?')) return;
    try {
      await deleteWikiPage(id);
      await loadTree();
      if (pageId === id && workspaceId) {
        navigate(`/workspaces/${workspaceId}/wiki`);
        setPage(null);
      }
    } catch (e: any) {
      alert(e?.message || 'Delete failed');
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

  if (!workspaceId) {
    return <p>Select a workspace.</p>;
  }

  return (
    <div
      style={{
        display: 'flex',
        height: 'calc(100vh - 56px)',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <aside
        style={{
          width: 280,
          borderRight: '1px solid #EAECF0',
          overflow: 'auto',
          flexShrink: 0,
          background: '#FCFCFD',
        }}
      >
        <WikiTree
          nodes={tree}
          selectedPageId={pageId}
          canEdit={!!caps.canEditWiki}
          canManage={!!caps.canManageWiki}
          onSelect={goToPage}
          onCreateChild={handleCreate}
          onDelete={handleDelete}
        />
      </aside>
      <main
        style={{
          flex: 1,
          padding: 20,
          minWidth: 0,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: pageId && page ? 'hidden' : 'auto',
        }}
      >
        {loading && <p>Loading wiki…</p>}
        {error && <p style={{ color: '#B42318' }}>{error}</p>}
        {!loading && !error && !pageId && (
          <div>
            <h2 style={{ margin: '0 0 8px' }}>Workspace Wiki</h2>
            <p style={{ color: '#667085' }}>
              Select a page from the tree or create a new page to start documenting.
            </p>
          </div>
        )}
        {!loading && !error && pageId && page && (
          <WikiPageEditor
            page={page}
            canEdit={!!caps.canEditWiki}
            onSave={handleSave}
          />
        )}
        {!loading && !error && pageId && !page && <p>Page not found.</p>}
      </main>
    </div>
  );
}
