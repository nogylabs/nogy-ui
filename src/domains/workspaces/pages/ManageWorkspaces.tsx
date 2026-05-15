import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Settings,
  Trash2,
  Plus,
  FolderCode,
  FolderGit2,
  FolderRoot,
  FolderDot,
  FolderClock,
  Search,
  RotateCcw,
} from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import EditWorkspaceModal from '../components/EditWorkspaceModal';
import WorkspacePurgeProgress, { type WorkspacePurgeStepLine } from '../components/WorkspacePurgeProgress';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';

const getWorkspaceIcon = (type: string) => {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={16} />;
    case 'PROGRAM':
      return <FolderGit2 size={16} />;
    case 'PORTFOLIO':
      return <FolderRoot size={16} />;
    case 'CUSTOM':
      return <FolderDot size={16} />;
    case 'SERVICE_DESK':
      return <FolderClock size={16} />;
    default:
      return <FolderCode size={16} />;
  }
};

type PurgePreviewDto = {
  eligible: boolean;
  blockReason?: string;
  counts: {
    activities: number;
    boards: number;
    memberships: number;
    attachmentLinks: number;
    childWorkspaces: number;
  };
  warningLines: string[];
};

type LinkedSchemes = {
  activityTypeScheme: { id: string; name: string } | null;
  screenScheme: { id: string; name: string } | null;
  activityFlowSchema: { id: string; name: string } | null;
};

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  path: string;
  createdAt: string;
  visibility?: 'OPEN' | 'PRIVATE';
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  _count?: { activities: number; memberships: number; boards: number };
  linkedSchemes?: LinkedSchemes;
};

type LifecycleTab = 'ALL' | 'ACTIVE' | 'ARCHIVED';

function authHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function purgeSchemeBulletsFallback(w: Workspace): string[] {
  const ls = w.linkedSchemes;
  const lines: string[] = [
    'Purging removes workspace-owned data in the database (activities, boards, memberships, matrix, etc.).',
    'Review global scheme catalog entries separately if your process requires manual cleanup of shared definitions.',
  ];
  if (ls?.screenScheme?.name) lines.push(`Screen scheme (linked): ${ls.screenScheme.name}`);
  if (ls?.activityTypeScheme?.name) lines.push(`Activity type scheme (linked): ${ls.activityTypeScheme.name}`);
  if (ls?.activityFlowSchema?.name) lines.push(`Flow schema (linked): ${ls.activityFlowSchema.name}`);
  return lines;
}

export default function ManageWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [lifecycleTab, setLifecycleTab] = useState<LifecycleTab>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editWorkspace, setEditWorkspace] = useState<Workspace | null>(null);
  const [archiveWorkspace, setArchiveWorkspace] = useState<Workspace | null>(null);
  const [purgeWorkspace, setPurgeWorkspace] = useState<Workspace | null>(null);
  const [purgePreview, setPurgePreview] = useState<PurgePreviewDto | null>(null);
  const [purgePreviewLoading, setPurgePreviewLoading] = useState(false);
  const [purgePreviewError, setPurgePreviewError] = useState<string | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [purgeProgressOpen, setPurgeProgressOpen] = useState(false);
  const [purgeProgressName, setPurgeProgressName] = useState('');
  const [purgeProgressSteps, setPurgeProgressSteps] = useState<WorkspacePurgeStepLine[]>([]);
  const [purgeProgressRequesting, setPurgeProgressRequesting] = useState(false);
  const [purgeProgressError, setPurgeProgressError] = useState<string | null>(null);
  const [restoreLoadingId, setRestoreLoadingId] = useState<string | null>(null);

  const fetchWorkspaces = useCallback(async () => {
    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const lc = lifecycleTab.toLowerCase();
      const response = await fetch(`${base}/api/workspaces?lifecycle=${lc}`, {
        credentials: 'include',
        headers: authHeaders(),
      });
      const data = await response.json();
      setWorkspaces(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch workspaces:', error);
      setWorkspaces([]);
    } finally {
      setLoading(false);
    }
  }, [lifecycleTab]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return workspaces;
    const q = searchQuery.trim().toLowerCase();
    return workspaces.filter((w) => {
      return (
        w.name.toLowerCase().includes(q) ||
        w.slug.toLowerCase().includes(q) ||
        (w as { description?: string }).description?.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, workspaces]);

  const handleRestore = async (workspace: Workspace) => {
    try {
      setRestoreLoadingId(workspace.id);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const res = await fetch(`${base}/api/workspaces/${workspace.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({ lifecycleStatus: 'ACTIVE' }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.error('Failed to restore workspace:', data);
        return;
      }
      await fetchWorkspaces();
    } catch (e) {
      console.error('Restore workspace error:', e);
    } finally {
      setRestoreLoadingId(null);
    }
  };

  useEffect(() => {
    if (!purgeWorkspace) {
      setPurgePreview(null);
      setPurgePreviewError(null);
      setPurgePreviewLoading(false);
      return;
    }
    let cancelled = false;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    setPurgePreview(null);
    setPurgePreviewError(null);
    setPurgePreviewLoading(true);
    void (async () => {
      try {
        const res = await fetch(`${base}/api/workspaces/${purgeWorkspace.id}/purge-preview`, {
          credentials: 'include',
          headers: authHeaders(),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setPurgePreviewError(
            typeof data?.message === 'string' ? data.message : `Preview failed (${res.status})`
          );
          return;
        }
        if (data?.preview && Array.isArray(data.preview.warningLines)) {
          setPurgePreview(data.preview as PurgePreviewDto);
        } else {
          setPurgePreviewError('Invalid preview response');
        }
      } catch (e) {
        if (!cancelled) setPurgePreviewError('Could not load purge preview');
      } finally {
        if (!cancelled) setPurgePreviewLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [purgeWorkspace]);

  const purgeWarningBullets = useMemo((): string[] => {
    if (!purgeWorkspace) return [];
    if (purgePreviewLoading) return ['Loading purge preview…'];
    if (purgePreviewError) {
      return [purgePreviewError, ...purgeSchemeBulletsFallback(purgeWorkspace)];
    }
    if (purgePreview?.warningLines?.length) return purgePreview.warningLines;
    return purgeSchemeBulletsFallback(purgeWorkspace);
  }, [purgePreview, purgePreviewError, purgePreviewLoading, purgeWorkspace]);

  const purgeConfirmExtraDisabled = purgePreviewLoading || purgePreview?.eligible === false;

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {purgeProgressOpen ? (
        <WorkspacePurgeProgress
          workspaceName={purgeProgressName}
          steps={purgeProgressSteps}
          isRequesting={purgeProgressRequesting}
          error={purgeProgressError}
          onClose={() => {
            setPurgeProgressOpen(false);
            setPurgeProgressSteps([]);
            setPurgeProgressError(null);
            setPurgeProgressRequesting(false);
          }}
        />
      ) : null}
      <div style={headerWrapStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', margin: 0 }}>Manage workspaces</h2>
          <button style={createBtnStyle} onClick={() => setCreateModalOpen(true)}>
            <Plus size={16} />
            Create Workspace
          </button>
        </div>
        <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
          Search and filter all workspaces you govern. Active workspaces are listed by default; archive to take a
          workspace offline from discovery, then restore or permanently delete from the Archived tab.
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 520 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workspaces..."
              style={searchInputStyle}
            />
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <ActionToggleButton text="All" selected={lifecycleTab === 'ALL'} onClick={() => setLifecycleTab('ALL')} />
            <ActionToggleButton
              text="Active"
              selected={lifecycleTab === 'ACTIVE'}
              onClick={() => setLifecycleTab('ACTIVE')}
            />
            <ActionToggleButton
              text="Archived"
              selected={lifecycleTab === 'ARCHIVED'}
              onClick={() => setLifecycleTab('ARCHIVED')}
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No workspaces in this view. Try another tab or clear the search filter.
        </div>
      ) : (
        <div style={{ ...tableContainerStyle, marginTop: 16 }}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={{ ...headerCellStyle, width: 40 }}>Type</th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Key</th>
                <th style={headerCellStyle}>Path</th>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Created</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((workspace) => {
                const archived = workspace.lifecycleStatus === 'ARCHIVED';
                return (
                  <tr key={workspace.id} style={rowStyle}>
                    <td style={{ ...cellStyle, textAlign: 'center' }}>{getWorkspaceIcon(workspace.type)}</td>
                    <td style={cellStyle}>{workspace.name}</td>
                    <td style={cellStyle}>
                      <span style={keyBadgeStyle}>{workspace.slug}</span>
                    </td>
                    <td style={cellStyle}>
                      <code style={{ fontSize: 12, color: '#667085' }}>{workspace.path}</code>
                    </td>
                    <td style={cellStyle}>
                      <span style={archived ? archivedBadgeStyle : activeBadgeStyle}>
                        {archived ? 'Archived' : 'Active'}
                      </span>
                    </td>
                    <td style={cellStyle}>{new Date(workspace.createdAt).toLocaleDateString()}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <ActionIconButton
                          icon={Settings}
                          onClick={() => setEditWorkspace(workspace)}
                          title="Edit workspace"
                        />
                        {archived ? (
                          <>
                            <ActionIconButton
                              icon={RotateCcw}
                              onClick={() => void handleRestore(workspace)}
                              title="Restore workspace"
                              disabled={restoreLoadingId === workspace.id}
                            />
                            <ActionIconButton
                              icon={Trash2}
                              onClick={() => setPurgeWorkspace(workspace)}
                              title="Permanently delete workspace"
                              color="#F04438"
                            />
                          </>
                        ) : (
                          <ActionIconButton
                            icon={Trash2}
                            onClick={() => setArchiveWorkspace(workspace)}
                            title="Archive workspace"
                            color="#F79009"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateWorkspaceModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={() => {
          void fetchWorkspaces();
          setCreateModalOpen(false);
        }}
      />

      <EditWorkspaceModal
        isOpen={!!editWorkspace}
        onClose={() => setEditWorkspace(null)}
        onUpdated={() => {
          void fetchWorkspaces();
          setEditWorkspace(null);
        }}
        workspace={editWorkspace}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(archiveWorkspace)}
        title="Archive workspace?"
        requireTypedConfirm={false}
        message={
          <div>
            This workspace will become <strong>inactive</strong> and will not be reachable from normal discovery lists.
            Direct links will show an archived state until you restore or permanently delete it.
          </div>
        }
        itemLabel={archiveWorkspace?.name || ''}
        warningBullets={
          archiveWorkspace
            ? [
                `${archiveWorkspace._count?.activities ?? 0} activities`,
                `${archiveWorkspace._count?.memberships ?? 0} memberships`,
                `${archiveWorkspace._count?.boards ?? 0} boards`,
                ...(archiveWorkspace.visibility === 'OPEN'
                  ? [
                      'Visibility is OPEN — implicit guests may have been able to browse this workspace before archive.',
                    ]
                  : []),
              ]
            : []
        }
        confirmButtonLabel={archiveLoading ? 'Archiving…' : 'Archive workspace'}
        loading={archiveLoading}
        onCancel={() => {
          if (archiveLoading) return;
          setArchiveWorkspace(null);
        }}
        onConfirm={async () => {
          if (!archiveWorkspace) return;
          try {
            setArchiveLoading(true);
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
            const response = await fetch(`${base}/api/workspaces/${archiveWorkspace.id}`, {
              method: 'PATCH',
              credentials: 'include',
              headers: authHeaders(),
              body: JSON.stringify({ lifecycleStatus: 'ARCHIVED' }),
            });
            if (!response.ok) {
              const data = await response.json().catch(() => ({}));
              console.error('Failed to archive workspace:', data);
              return;
            }
            setArchiveWorkspace(null);
            await fetchWorkspaces();
          } catch (err) {
            console.error('Archive workspace error:', err);
          } finally {
            setArchiveLoading(false);
          }
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(purgeWorkspace)}
        title="Permanently delete workspace"
        message={
          <div>
            This action <strong>cannot be undone</strong>. All workspace-owned data will be removed from the database.
          </div>
        }
        itemLabel={purgeWorkspace?.name || ''}
        warningBullets={purgeWarningBullets}
        confirmExtraDisabled={purgeConfirmExtraDisabled}
        confirmButtonLabel="Delete permanently"
        loading={false}
        onCancel={() => {
          setPurgeWorkspace(null);
        }}
        onConfirm={async () => {
          if (!purgeWorkspace) return;
          const w = purgeWorkspace;
          setPurgeWorkspace(null);
          setPurgeProgressName(w.name);
          setPurgeProgressSteps([]);
          setPurgeProgressError(null);
          setPurgeProgressRequesting(true);
          setPurgeProgressOpen(true);
          try {
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
            const response = await fetch(`${base}/api/workspaces/${w.id}`, {
              method: 'DELETE',
              credentials: 'include',
              headers: authHeaders(),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
              setPurgeProgressError(
                typeof data?.message === 'string' ? data.message : `Delete failed (${response.status})`
              );
              setPurgeProgressRequesting(false);
              return;
            }
            const rawSteps = data?.steps;
            setPurgeProgressSteps(Array.isArray(rawSteps) ? rawSteps : []);
            setPurgeProgressRequesting(false);
            await fetchWorkspaces();
          } catch (err) {
            console.error('Purge workspace error:', err);
            setPurgeProgressError('Network error. Please try again.');
            setPurgeProgressRequesting(false);
          }
        }}
      />
    </div>
  );
}

const createBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  padding: '10px 16px',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
};

const headerWrapStyle: React.CSSProperties = {
  padding: 20,
  borderBottom: '1px solid #EAECF0',
  background: '#fff',
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px 10px 36px',
  fontSize: 13,
  outline: 'none',
};

const tableContainerStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 12,
  overflow: 'hidden',
  background: '#fff',
};

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
};

const headerRowStyle: React.CSSProperties = {
  background: '#F9FAFB',
  borderBottom: '1px solid #EAECF0',
};

const headerCellStyle: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};

const rowStyle: React.CSSProperties = {
  borderBottom: '1px solid #EAECF0',
  transition: 'background 0.15s',
};

const cellStyle: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 14,
  color: '#344054',
};

const keyBadgeStyle: React.CSSProperties = {
  padding: '4px 8px',
  background: '#F2F4F7',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 600,
  color: '#344054',
  fontFamily: 'monospace',
};

const activeBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 600,
  background: '#ECFDF3',
  color: '#027A48',
};

const archivedBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: 6,
  fontSize: 12,
  fontWeight: 600,
  background: '#F2F4F7',
  color: '#344054',
};
