import { workspaceHref } from '../../../shared/routing/readable-path';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Filter,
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
  UserCheck,
} from 'lucide-react';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import EditWorkspaceModal from '../components/EditWorkspaceModal';
import WorkspacePurgeProgress, { type WorkspacePurgeStepLine } from '../components/WorkspacePurgeProgress';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { useSettingsListSelection } from '../../../shared/components/settings/useSettingsListSelection';
import { showToast } from '../../../shared/components/toast';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';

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
    wikiPages?: number;
    whiteboards?: number;
  };
  warningLines: string[];
};

type LinkedSchemes = {
  activityTypeScheme: { id: string; name: string } | null;
  screenScheme: { id: string; name: string } | null;
  activityFlowSchema: { id: string; name: string } | null;
};

type Workspace = {
  canonicalPath?: string;
  id: string;
  name: string;
  slug: string;
  type: string;
  path: string;
  createdAt: string;
  visibility?: 'OPEN' | 'PRIVATE';
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  _count?: {
    activities: number;
    memberships: number;
    boards: number;
    wikiPages?: number;
    whiteboards?: number;
  };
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
  const [bulkArchiveOpen, setBulkArchiveOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const fetchWorkspaces = useCallback(async () => {
    setLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      // Load all lifecycles once so SegmentedTabs can show accurate counts (NGB-080 / NG-738).
      const response = await fetch(`${base}/api/workspaces?lifecycle=all`, {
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
  }, []);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  const searchedWorkspaces = useMemo(() => {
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

  const tabCounts = useMemo(
    () => ({
      ALL: searchedWorkspaces.length,
      ACTIVE: searchedWorkspaces.filter((w) => w.lifecycleStatus !== 'ARCHIVED').length,
      ARCHIVED: searchedWorkspaces.filter((w) => w.lifecycleStatus === 'ARCHIVED').length,
    }),
    [searchedWorkspaces],
  );

  const filtered = useMemo(() => {
    if (lifecycleTab === 'ALL') return searchedWorkspaces;
    if (lifecycleTab === 'ACTIVE') {
      return searchedWorkspaces.filter((w) => w.lifecycleStatus !== 'ARCHIVED');
    }
    return searchedWorkspaces.filter((w) => w.lifecycleStatus === 'ARCHIVED');
  }, [lifecycleTab, searchedWorkspaces]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when tab/filter data changes
  }, [lifecycleTab, filtered.length]);

  const selectedActive = selection.selectedItems.filter((w) => w.lifecycleStatus !== 'ARCHIVED');
  const selectedArchived = selection.selectedItems.filter((w) => w.lifecycleStatus === 'ARCHIVED');
  const canBulkArchive = selectedActive.length > 0;
  /** Permanent delete is enabled for any selection; actives are archived then purged (API requires ARCHIVED). */
  const canBulkDelete = selection.selectionCount > 0;
  const bulkDeleteCount = selection.selectionCount;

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

  const handleBulkArchive = async () => {
    if (selectedActive.length === 0) return;
    setBulkLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      let ok = 0;
      let fail = 0;
      for (const w of selectedActive) {
        const res = await fetch(`${base}/api/workspaces/${w.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: authHeaders(),
          body: JSON.stringify({ lifecycleStatus: 'ARCHIVED' }),
        });
        if (res.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 workspace archived' : `${ok} workspaces archived`,
          icon: { name: 'Archive' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} archive request(s) failed` });
      setBulkArchiveOpen(false);
      selection.clearSelection();
      await fetchWorkspaces();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    const targets = selection.selectedItems;
    if (targets.length === 0) return;
    setBulkLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      let ok = 0;
      let fail = 0;
      for (const w of targets) {
        let readyToPurge = w.lifecycleStatus === 'ARCHIVED';
        if (!readyToPurge) {
          const archiveRes = await fetch(`${base}/api/workspaces/${w.id}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: authHeaders(),
            body: JSON.stringify({ lifecycleStatus: 'ARCHIVED' }),
          });
          readyToPurge = archiveRes.ok;
        }
        if (!readyToPurge) {
          fail += 1;
          continue;
        }
        const res = await fetch(`${base}/api/workspaces/${w.id}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: authHeaders(),
        });
        if (res.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 workspace deleted' : `${ok} workspaces deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      selection.clearSelection();
      await fetchWorkspaces();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading workspaces...</div>;
  }

  return (
    <div>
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

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Manage workspaces</h2>
        <button style={createBtnStyle} onClick={() => setCreateModalOpen(true)}>
          <Plus size={16} />
          Create Workspace
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Search and filter all workspaces you govern. Active workspaces are listed by default; archive to take a
        workspace offline from discovery, then restore or permanently delete from the Archived tab.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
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
        <SettingsListControls
          rangeStart={pager.rangeStart}
          rangeEnd={pager.rangeEnd}
          total={pager.total}
          pageIndex={pager.pageIndex}
          totalPages={pager.totalPages}
          pageSize={pager.pageSize}
          onPageSizeChange={pager.setPageSize}
          canPrev={pager.canPrev}
          canNext={pager.canNext}
          onPrev={pager.goPrev}
          onNext={pager.goNext}
          selectionCount={selection.selectionCount}
          actionsOpen={selection.actionsOpen}
          onActionsOpenChange={selection.setActionsOpen}
          menuActions={[
            {
              key: 'archive',
              label: 'Archive',
              icon: 'archive',
              tone: 'danger',
              disabled: !canBulkArchive,
              onClick: () => setBulkArchiveOpen(true),
            },
            {
              key: 'delete',
              label: 'Delete',
              icon: 'delete',
              tone: 'danger',
              disabled: !canBulkDelete,
              onClick: () => setBulkDeleteOpen(true),
            },
          ]}
          leading={
            <SegmentedTabs<LifecycleTab>
              aria-label="Workspace lifecycle"
              value={lifecycleTab}
              onChange={(next) => {
                setLifecycleTab(next);
                selection.clearSelection();
              }}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'ACTIVE', label: 'Active', icon: UserCheck, count: tabCounts.ACTIVE },
                { value: 'ARCHIVED', label: 'Archived', icon: Archive, count: tabCounts.ARCHIVED },
              ]}
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No workspaces in this view. Try another tab or clear the search filter.
        </div>
      ) : (
        <div style={tableContainerStyle}>
          <table style={tableStyle}>
            <thead>
              <tr style={headerRowStyle}>
                <th style={{ ...headerCellStyle, width: 40, padding: '10px 8px' }}>
                  <SettingsListCheckbox
                    checked={selection.allSelectableSelected}
                    indeterminate={selection.someSelectableSelected && !selection.allSelectableSelected}
                    onChange={(v) => selection.toggleSelectAll(v)}
                    aria-label="Select all workspaces"
                  />
                </th>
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
              {pager.pageItems.map((workspace) => {
                const archived = workspace.lifecycleStatus === 'ARCHIVED';
                const isSelected = selection.selectedIds.has(workspace.id);
                return (
                  <tr
                    key={workspace.id}
                    style={{
                      ...rowStyle,
                      background: isSelected ? '#EFF6FF' : undefined,
                    }}
                  >
                    <td
                      style={{ ...cellStyle, width: 40, padding: '10px 8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SettingsListCheckbox
                        checked={isSelected}
                        onChange={() => selection.toggleSelect(workspace.id)}
                        aria-label={`Select ${workspace.name}`}
                      />
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'center' }}>{getWorkspaceIcon(workspace.type)}</td>
                    <td style={cellStyle}>
                      <Link
                        to={`${workspaceHref(workspace.id, workspace.canonicalPath)}/settings`}
                        style={{ color: '#111827', textDecoration: 'none', fontWeight: 500 }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'underline';
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLAnchorElement).style.textDecoration = 'none';
                        }}
                      >
                        {workspace.name}
                      </Link>
                    </td>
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
                            icon={Archive}
                            onClick={() => setArchiveWorkspace(workspace)}
                            title="Archive workspace"
                            color="#F04438"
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

      <ConfirmDeleteModal
        isOpen={bulkArchiveOpen}
        title="Archive workspaces?"
        requireTypedConfirm={false}
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Archive <strong>{selectedActive.length}</strong> selected{' '}
            {selectedActive.length === 1 ? 'workspace' : 'workspaces'}? They will become inactive until restored or
            permanently deleted.
          </p>
        }
        itemLabel={`${selectedActive.length} workspace${selectedActive.length === 1 ? '' : 's'}`}
        confirmButtonLabel="Archive workspace"
        loading={bulkLoading}
        onCancel={() => setBulkArchiveOpen(false)}
        onConfirm={() => void handleBulkArchive()}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Permanently delete workspaces"
        message={
          <div style={{ marginTop: 12, color: '#344054' }}>
            <p style={{ margin: '0 0 12px' }}>
              Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
              {bulkDeleteCount === 1 ? 'workspace' : 'workspaces'}? This cannot be undone.
            </p>
            {selectedActive.length > 0 ? (
              <p style={{ margin: 0 }}>
                Active workspaces in the selection will be archived first, then permanently deleted.
              </p>
            ) : null}
          </div>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of workspaces to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete permanently"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}

import {
  settingsCellStyle as cellStyle,
  settingsCreateBtnStyle as createBtnStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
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
