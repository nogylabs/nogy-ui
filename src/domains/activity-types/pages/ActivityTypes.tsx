import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit, Plus, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import TypeFormModal from '../components/TypeFormModal';
import ActionIconButton from '../../../shared/components/ActionIconButton';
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

const renderIcon = (iconName?: string, size = 18, color?: string) => {
  if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
  return <IconComponent size={size} color={color || 'currentColor'} />;
};

type ActivityType = {
  id: string;
  key: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  createdAt: string;
};

export default function ActivityTypes() {
  const [types, setTypes] = useState<ActivityType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<ActivityType | null>(null);
  const [deleteType, setDeleteType] = useState<ActivityType | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    [],
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const fetchTypes = useCallback(async () => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-types`, { credentials: 'include' });
      const data = await response.json();
      setTypes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch activity types:', error);
      setTypes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTypes();
  }, [fetchTypes]);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return types;
    const q = searchQuery.trim().toLowerCase();
    return types.filter((t) => {
      const name = (t.name || '').toLowerCase();
      const key = (t.key || '').toLowerCase();
      const description = (t.description || '').toLowerCase();
      return name.includes(q) || key.includes(q) || description.includes(q);
    });
  }, [types, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const handleEdit = (type: ActivityType) => {
    setEditingType(type);
    setModalOpen(true);
  };

  const handleCreate = () => {
    setEditingType(null);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteType) return;

    try {
      setDeleteLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-types/${deleteType.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to delete activity type' });
        return;
      }

      setDeleteType(null);
      setDeleteWarningBullets([]);
      await fetchTypes();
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
      let ok = 0;
      let fail = 0;
      for (const item of selection.selectedItems) {
        const response = await fetch(`${base}/api/workspace-settings/activity-types/${item.id}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 activity type deleted' : `${ok} activity types deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) {
        showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      }
      setBulkDeleteOpen(false);
      selection.clearSelection();
      await fetchTypes();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity types...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Types</h2>
        <button type="button" onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Add Activity Type</span>
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Define the catalog of activity types available to workspaces (icon, key, and description). Types can be
        included in activity type schemes; deleting a type that is still referenced may require scheme cleanup.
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
              placeholder="Search activity types by name, key, or description..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {types.length === 0
            ? 'No activity types yet. Add one to get started.'
            : 'No activity types match your search.'}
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
                    aria-label="Select all activity types"
                  />
                </th>
                <th style={headerCellStyle}>Icon</th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Key</th>
                <th style={headerCellStyle}>Description</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((type) => {
                const isSelected = selection.selectedIds.has(type.id);
                return (
                  <tr key={type.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                    <td
                      style={{ ...cellStyle, width: 40, padding: '10px 8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SettingsListCheckbox
                        checked={isSelected}
                        onChange={() => selection.toggleSelect(type.id)}
                        aria-label={`Select ${type.name}`}
                      />
                    </td>
                    <td style={{ ...cellStyle, textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {renderIcon(type.icon, 20, type.color || '#667085')}
                      </div>
                    </td>
                    <td style={cellStyle}>{type.name}</td>
                    <td style={cellStyle}>
                      <code>{type.key}</code>
                    </td>
                    <td style={cellStyle}>{type.description || '—'}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <ActionIconButton icon={Edit} onClick={() => handleEdit(type)} title="Edit" />
                        <ActionIconButton
                          icon={Trash2}
                          onClick={() => {
                            setDeleteType(type);
                            setDeleteWarningBullets([]);
                            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
                            fetch(`${base}/api/workspace-settings/activity-types/${type.id}/usage`, {
                              credentials: 'include',
                            })
                              .then((r) => (r.ok ? r.json() : null))
                              .then((data) => {
                                const schemes: Array<{ id: string; name: string }> | undefined = data?.schemes;
                                if (!schemes || schemes.length === 0) return;
                                const bullets: Array<string | { label: string; href?: string }> = [];
                                bullets.push(`${schemes.length} Activity Type Schemes include this type`);
                                for (const s of schemes.slice(0, 8)) {
                                  bullets.push({ label: s.name, href: `/settings/activity-schemes/${s.id}` });
                                }
                                setDeleteWarningBullets(bullets);
                              })
                              .catch(() => {});
                          }}
                          title="Delete"
                          color="#B42318"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <TypeFormModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingType(null);
          }}
          onSaved={() => {
            setModalOpen(false);
            setEditingType(null);
            void fetchTypes();
          }}
          activityType={editingType}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteType)}
        title="Delete Activity Type"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{deleteType?.name}"</strong>?
          </p>
        }
        itemLabel={deleteType?.name || ''}
        confirmLabel="Type the activity type name to confirm:"
        confirmPlaceholder={deleteType?.name || ''}
        confirmButtonLabel="Delete activity type"
        warningBullets={deleteWarningBullets}
        loading={deleteLoading}
        onCancel={() => {
          setDeleteType(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity types"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'activity type' : 'activity types'}? This action cannot be undone.
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete activity types"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}
