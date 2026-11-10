import { useEffect, useMemo, useState } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import StatusFormModal from '../components/StatusFormModal';
import StatusDeleteModal from '../components/StatusDeleteModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import StatusLabel from '../../../shared/components/StatusLabel';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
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
import SettingsListCheckbox from '../../../shared/components/settings/SettingsListCheckbox';
import { showNotice } from '../../../shared/components/notice';

type ActivityStatus = {
  id: string;
  key: string;
  name: string;
  category: 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE';
  color?: string;
  defaultDescription: string;
  createdAt: string;
  _count?: { nodes: number };
};

export default function ActivityStatuses() {
  const [statuses, setStatuses] = useState<ActivityStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<ActivityStatus | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    status: ActivityStatus;
    flows: Array<{ id: string; name: string; version: number }>;
  } | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'WAITING' | 'DONE'>('TODO');
  const [color, setColor] = useState('gray');
  const [defaultDescription, setDefaultDescription] = useState('');
  const [error, setError] = useState('');
  const [duplicateError, setDuplicateError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editStatusFlows, setEditStatusFlows] = useState<Array<{ id: string; name: string; version: number }>>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return statuses;
    const q = searchQuery.trim().toLowerCase();
    return statuses.filter((s) => {
      const name = (s.name || '').toLowerCase();
      const key = (s.key || '').toLowerCase();
      return name.includes(q) || key.includes(q);
    });
  }, [statuses, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

  useEffect(() => {
    fetchStatuses();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchStatuses = async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) throw new Error('Failed to fetch statuses');
      const data = await response.json();
      setStatuses(Array.isArray(data) ? data : []);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch statuses:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingStatus(null);
    setName('');
    setCategory('TODO');
    setColor('gray');
    setDefaultDescription('');
    setError('');
    setDuplicateError('');
    setModalOpen(true);
  };

  const handleEdit = async (status: ActivityStatus) => {
    setEditingStatus(status);
    setName(status.name);
    setCategory(status.category);
    setColor(status.color || 'gray');
    setDefaultDescription(status.defaultDescription);
    setError('');
    setDuplicateError('');

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${status.id}/usage`, {
        credentials: 'include',
        headers,
      });

      if (response.ok) {
        const { flows } = await response.json();
        setEditStatusFlows(flows || []);
      } else {
        setEditStatusFlows([]);
      }
    } catch (error) {
      console.error('Error fetching status usage:', error);
      setEditStatusFlows([]);
    }

    setModalOpen(true);
  };

  const checkDuplicate = (statusName: string) => {
    if (!statusName.trim()) {
      setDuplicateError('');
      return;
    }

    const generatedKey = statusName.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
    const duplicate = statuses.find(s =>
      s.key === generatedKey && (!editingStatus || s.id !== editingStatus.id)
    );

    if (duplicate) {
      setDuplicateError(`A status with this name already exists: "${duplicate.name}"`);
    } else {
      setDuplicateError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const url = editingStatus
        ? `${base}/api/workspace-settings/activity-statuses/${editingStatus.id}`
        : `${base}/api/workspace-settings/activity-statuses`;

      const method = editingStatus ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers,
        credentials: 'include',
        body: JSON.stringify({ name, category, color, defaultDescription }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to save status');
        setSubmitting(false);
        return;
      }

      setModalOpen(false);
      fetchStatuses();
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = async (status: ActivityStatus) => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${status.id}/usage`, {
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to check status usage' });
        return;
      }

      const { flows } = await response.json();
      setDeleteModal({ status, flows: flows || [] });
    } catch (error) {
      console.error('Error checking status usage:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModal) return;

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${deleteModal.status.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to delete status' });
        return;
      }

      setDeleteModal(null);
      fetchStatuses();
    } catch (error) {
      console.error('Delete error:', error);
      showNotice({ variant: 'warning', message: 'Network error. Please try again.' });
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
        const response = await fetch(`${base}/api/workspace-settings/activity-statuses/${item.id}`, {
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
          message: ok === 1 ? '1 status deleted' : `${ok} statuses deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      await fetchStatuses();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity statuses...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Statuses</h2>
        <button type="button" onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Create Status</span>
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Statuses are the nodes in activity flows. Define names, keys, categories, and colors; statuses in use on
        published flows cannot be removed until unreferenced.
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
              placeholder="Search statuses by name or key..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {statuses.length === 0
            ? 'No activity statuses yet. Create one to get started.'
            : 'No statuses match your search.'}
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
                    aria-label="Select all statuses"
                  />
                </th>
                <th style={headerCellStyle}>Status</th>
                <th style={headerCellStyle}>Key</th>
                <th style={headerCellStyle}>Category</th>
                <th style={headerCellStyle}>Description</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((status) => {
                const isSelected = selection.selectedIds.has(status.id);
                return (
                <tr key={status.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      onChange={() => selection.toggleSelect(status.id)}
                      aria-label={`Select ${status.name}`}
                    />
                  </td>
                  <td style={cellStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <StatusLabel statusName={status.name} statusCategory={status.category} color={status.color || null} />
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <code style={{ fontSize: 12, color: '#667085' }}>{status.key}</code>
                  </td>
                  <td style={cellStyle}>
                    <span style={categoryBadgeStyle}>{status.category}</span>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085', maxWidth: 300 }}>
                      {status.defaultDescription || '-'}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Edit} onClick={() => handleEdit(status)} title="Edit status" />
                      <ActionIconButton icon={Trash2} onClick={() => handleDeleteClick(status)} title="Delete status" color="#B42318" />
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}

      {deleteModal && (
        <StatusDeleteModal
          status={deleteModal.status}
          flows={deleteModal.flows}
          onClose={() => setDeleteModal(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity statuses"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'status' : 'statuses'}? Statuses in use may fail to delete.
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete statuses"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />

      {modalOpen && (
        <StatusFormModal
          editingStatus={editingStatus}
          name={name}
          category={category}
          color={color}
          defaultDescription={defaultDescription}
          error={error}
          duplicateError={duplicateError}
          submitting={submitting}
          editStatusFlows={editStatusFlows}
          statuses={statuses}
          onNameChange={(val) => {
            setName(val);
            checkDuplicate(val);
          }}
          onCategoryChange={setCategory}
          onColorChange={setColor}
          onDescriptionChange={setDefaultDescription}
          onSubmit={handleSubmit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

const categoryBadgeStyle: React.CSSProperties = { display: 'inline-block', padding: '2px 8px', borderRadius: 12, background: '#F2F4F7', color: '#344054', fontSize: 12, fontWeight: 500 };
