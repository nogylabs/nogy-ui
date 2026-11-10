import { useEffect, useMemo, useState } from 'react';
import { Plus, Edit, Trash2, Maximize2, Copy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal, { type ConfirmDeleteWarningBullet } from '../../../shared/components/ConfirmDeleteModal';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import SettingsListSearchLeading from '../../../shared/components/settings/SettingsListSearchLeading';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { useSettingsListSelection } from '../../../shared/components/settings/useSettingsListSelection';
import {
  settingsCellStyle as cellStyle,
  settingsCreateBtnStyle as createBtnStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';
import { showToast } from '../../../shared/components/toast';
import WorkflowModal from '../components/WorkflowModal';
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';
import { showNotice } from '../../../shared/components/notice';

type ActivityFlow = {
  id: string;
  name: string;
  description?: string;
  latestPublishedVersionNumber: number;
  latestPublishedVersionId: string | null;
  currentDraftVersionId: string | null;
  hasDraft?: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    versions: number;
    assignments: number;
  };
};

export default function ActivityFlows() {
  const [flows, setFlows] = useState<ActivityFlow[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [flowToDelete, setFlowToDelete] = useState<ActivityFlow | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<ConfirmDeleteWarningBullet[]>([]);
  const [flowPreview, setFlowPreview] = useState<{
    flowId: string;
    flowName: string;
    flowVersion: number;
    nodes: any[];
    transitions: any[];
  } | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return flows;
    const q = searchQuery.trim().toLowerCase();
    return flows.filter((f) => {
      const name = (f.name || '').toLowerCase();
      const description = (f.description || '').toLowerCase();
      return name.includes(q) || description.includes(q);
    });
  }, [flows, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

  useEffect(() => {
    fetchFlows();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchFlows = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows`, {
        credentials: 'include',
        headers,
      });
      
      if (!response.ok) throw new Error('Failed to fetch flows');
      const data = await response.json();
      setFlows(Array.isArray(data) ? data : []);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch flows:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          name: 'New Workflow',
          description: '',
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to create flow' });
        return;
      }

      const newFlow = await response.json();
      navigate(`/settings/activity-flows/${newFlow.id}`);
    } catch (error) {
      console.error('Create flow error:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleEdit = (flow: ActivityFlow) => {
    navigate(`/settings/activity-flows/${flow.id}`);
  };

  const handleClone = async (flow: ActivityFlow) => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows/${flow.id}/clone`, {
        method: 'POST',
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to clone flow' });
        return;
      }

      const cloned = await response.json();
      navigate(`/settings/activity-flows/${cloned.id}`);
    } catch (error) {
      console.error('Clone flow error:', error);
      showNotice({ variant: 'warning', message: 'Failed to clone flow' });
    }
  };

  const handlePreviewPublished = async (flow: ActivityFlow) => {
    if (!flow.latestPublishedVersionNumber || flow.latestPublishedVersionNumber < 1) {
      showNotice({ variant: 'warning', message: 'Publish this workflow first to preview the published version.' });
      return;
    }
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    setPreviewLoadingId(flow.id);
    try {
      const response = await fetch(
        `${base}/api/workspace-settings/activity-flows/${flow.id}?version=${flow.latestPublishedVersionNumber}`,
        { credentials: 'include', headers }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to load published workflow' });
        return;
      }
      const data = await response.json();
      setFlowPreview({
        flowId: flow.id,
        flowName: data.name || flow.name,
        flowVersion: flow.latestPublishedVersionNumber,
        nodes: data.nodes || [],
        transitions: data.transitions || [],
      });
    } catch (e) {
      console.error(e);
      showNotice({ variant: 'warning', message: 'Failed to load workflow preview' });
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleDeleteClick = (flow: ActivityFlow) => {
    setFlowToDelete(flow);
    setDeleteConfirmName('');
    setDeleteModalOpen(true);
    setDeleteWarningBullets([]);

    const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspace-settings/activity-flows/${flow.id}/usage`, { credentials: 'include', headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.schemas)) return;
        const bullets: ConfirmDeleteWarningBullet[] = [];
        if (data.schemas.length > 0) {
          bullets.push(`${data.schemas.length} Activity Flow Schemes reference this flow`);
          data.schemas.slice(0, 8).forEach((s: any) => {
            if (s?.id && s?.name) {
              bullets.push({ label: s.name, href: `/settings/activity-flow-schemes/${s.id}` });
            }
          });
        }
        setDeleteWarningBullets(bullets);
      })
      .catch(() => {});
  };

  const handleDeleteConfirm = async () => {
    if (!flowToDelete || deleteConfirmName !== flowToDelete.name) {
      return;
    }

    try {
      setDeleteLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-flows/${flowToDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to delete flow' });
        return;
      }

      setDeleteModalOpen(false);
      setFlowToDelete(null);
      setDeleteConfirmName('');
      fetchFlows();
    } catch (error) {
      console.error('Delete error:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    } finally {
      setDeleteLoading(false);
    }
  };

  const bulkDeleteCount = selection.selectedItems.length;

  const handleBulkDelete = async () => {
    if (bulkDeleteCount === 0) return;
    setBulkLoading(true);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      let ok = 0;
      let fail = 0;
      for (const item of selection.selectedItems) {
        const response = await fetch(`${base}/api/workspace-settings/activity-flows/${item.id}`, {
          method: 'DELETE',
          credentials: 'include',
          headers,
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 flow deleted' : `${ok} flows deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      await fetchFlows();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity flows...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Flows</h2>
        <button type="button" onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Create Flow</span>
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Activity flows define workflow states and transitions. Build visual workflows with statuses, rules, and publish
        versions for use in flow schemes.
      </div>

      <div style={{ marginBottom: 16 }}>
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
              key: 'delete',
              label: 'Delete',
              tone: 'danger',
              icon: 'delete',
              disabled: selection.selectionCount === 0,
              onClick: () => setBulkDeleteOpen(true),
            },
          ]}
          leading={
            <SettingsListSearchLeading
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search flows by name or description..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {flows.length === 0
            ? 'No activity flows yet. Create one to get started.'
            : 'No flows match your search.'}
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
                    aria-label="Select all flows"
                  />
                </th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Description</th>
                <th style={headerCellStyle}>Latest Version</th>
                <th style={headerCellStyle}>Draft Status</th>
                <th style={headerCellStyle}>Created</th>
                <th style={headerCellStyle}>Updated</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((flow) => {
                const isSelected = selection.selectedIds.has(flow.id);
                return (
                <tr key={flow.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      onChange={() => selection.toggleSelect(flow.id)}
                      aria-label={`Select ${flow.name}`}
                    />
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 500 }}>{flow.name}</div>
                  </td>
                  <td style={cellStyle}>{flow.description || '-'}</td>
                  <td style={cellStyle}>
                    {flow.latestPublishedVersionNumber === 0 ? (
                      <span style={{ color: '#667085' }}>Not published</span>
                    ) : (
                      <span style={{ color: '#10B981', fontWeight: 500 }}>v{flow.latestPublishedVersionNumber}</span>
                    )}
                  </td>
                  <td style={cellStyle}>
                    {flow.hasDraft ? (
                      <span style={draftBadgeStyle}>Has draft</span>
                    ) : (
                      <span style={publishedBadgeStyle}>Published</span>
                    )}
                  </td>
                  <td style={cellStyle}>
                    <span style={{ fontSize: 13, color: '#667085' }}>{formatDate(flow.createdAt)}</span>
                  </td>
                  <td style={cellStyle}>
                    <span style={{ fontSize: 13, color: '#667085' }}>{formatDate(flow.updatedAt)}</span>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton
                        icon={Maximize2}
                        onClick={() => handlePreviewPublished(flow)}
                        title="Preview published workflow"
                        disabled={previewLoadingId === flow.id}
                      />
                      <ActionIconButton icon={Edit} onClick={() => handleEdit(flow)} title="Edit flow" />
                      <ActionIconButton icon={Copy} onClick={() => handleClone(flow)} title="Clone flow" />
                      <ActionIconButton icon={Trash2} onClick={() => handleDeleteClick(flow)} title="Delete flow" color="#B42318" />
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}

      {flowPreview && (
        <WorkflowModal
          flowId={flowPreview.flowId}
          currentStatus={{ id: '', name: '—', color: 'gray' }}
          flowNodes={flowPreview.nodes}
          flowTransitions={flowPreview.transitions}
          flowName={flowPreview.flowName}
          flowVersion={flowPreview.flowVersion}
          flowStatus="PUBLISHED"
          onClose={() => setFlowPreview(null)}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModalOpen && flowToDelete)}
        title="Delete Activity Flow"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{flowToDelete?.name}"</strong>?
          </p>
        }
        itemLabel={flowToDelete?.name || ''}
        confirmLabel="Type the flow name to confirm:"
        confirmPlaceholder={flowToDelete?.name || ''}
        warningBullets={[
          'This action cannot be undone. Nodes and transitions will be permanently deleted.',
          ...deleteWarningBullets,
        ]}
        confirmButtonLabel="Delete flow"
        loading={deleteLoading}
        onCancel={() => {
          setDeleteModalOpen(false);
          setFlowToDelete(null);
          setDeleteConfirmName('');
        }}
        onConfirm={handleDeleteConfirm}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity flows"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'flow' : 'flows'}? Nodes and transitions will be removed.
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete flows"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}

const draftBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: 12,
  background: '#FEF3F2',
  color: '#B42318',
  fontSize: 12,
  fontWeight: 500,
};

const publishedBadgeStyle: React.CSSProperties = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: 12,
  background: '#ECFDF5',
  color: '#027A48',
  fontSize: 12,
  fontWeight: 500,
};
