import { workspaceHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2 } from 'lucide-react';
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

type FieldScheme = {
  id: string;
  name: string;
  description?: string;
  fields: Array<{
    id: string;
    field: {
      id: string;
      key: string;
      name: string;
      type: string;
      isSystem: boolean;
    };
    required: boolean;
    hidden: boolean;
  }>;
  _count: {
    screens: number;
  };
  updatedAt: string;
};

export default function ActivityFieldSchemes() {
  const navigate = useNavigate();
  const [schemes, setSchemes] = useState<FieldScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<FieldScheme | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return schemes;
    const q = searchQuery.trim().toLowerCase();
    return schemes.filter((s) => {
      const name = (s.name || '').toLowerCase();
      const description = (s.description || '').toLowerCase();
      return name.includes(q) || description.includes(q);
    });
  }, [schemes, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered, (scheme) => scheme._count.screens === 0);

  useEffect(() => {
    fetchSchemes();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchSchemes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch schemes');
      const data = await response.json();
      setSchemes(data);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch schemes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes/${deleteModal.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      }

      setDeleteModal(null);
      setDeleteWarningBullets([]);
      fetchSchemes();
    } catch (error: any) {
      console.error('Failed to delete scheme:', error);
      showNotice({ variant: 'warning', message: error.message });
    } finally {
      setDeleteLoading(false);
    }
  };

  const bulkDeleteCount = selection.selectedItems.length;

  const handleBulkDelete = async () => {
    if (bulkDeleteCount === 0) return;
    setBulkLoading(true);
    try {
      const token = localStorage.getItem('token');
      let ok = 0;
      let fail = 0;
      for (const item of selection.selectedItems) {
        const response = await fetch(`${base}/api/workspace-settings/field-schemes/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 field scheme deleted' : `${ok} field schemes deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      await fetchSchemes();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const renderFields = (fields: FieldScheme['fields']) => {
    const systemFields = fields.filter(f => f.field.isSystem);
    const customFields = fields.filter(f => !f.field.isSystem);

    return (
      <div style={{ fontSize: 13, color: '#344054' }}>
        <div style={{ color: '#10B981', fontWeight: 500, marginBottom: 4 }}>
          System: {systemFields.map(f => f.field.name).join(', ')}
        </div>
        {customFields.length > 0 && (
          <div style={{ color: '#667085' }}>
            Custom: {customFields.map(f => f.field.name).join(', ')}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{ fontSize: 14, color: '#667085' }}>Loading...</div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Field Schemes</h2>
        <button type="button" onClick={() => navigate('/settings/activity-field-schemes/new')} style={createBtnStyle}>
          <Plus size={16} />
          Create Field Scheme
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Field schemes group system and custom fields for screens and workspaces. Schemes linked to screens cannot be
        deleted until those references are removed.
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
              placeholder="Search field schemes by name or description..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {schemes.length === 0
            ? 'No field schemes yet. Create one to get started.'
            : 'No field schemes match your search.'}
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
                    aria-label="Select all field schemes"
                  />
                </th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Fields</th>
                <th style={{ ...headerCellStyle, width: 140 }}>Updated</th>
                <th style={{ ...headerCellStyle, width: 100, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((scheme) => {
                const isSelected = selection.selectedIds.has(scheme.id);
                const canSelect = selection.isSelectable(scheme);
                return (
                <tr key={scheme.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      disabled={!canSelect}
                      onChange={() => selection.toggleSelect(scheme.id)}
                      aria-label={`Select ${scheme.name}`}
                    />
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{scheme.name}</div>
                    {scheme.description && (
                      <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
                        {scheme.description}
                      </div>
                    )}
                  </td>
                  <td style={cellStyle}>
                    {renderFields(scheme.fields)}
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {new Date(scheme.updatedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => navigate(`/settings/activity-field-schemes/${scheme.id}`)} title="Edit" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(scheme);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/field-schemes/${scheme.id}/usage`, {
                            headers: { Authorization: `Bearer ${token}` },
                          })
                            .then((r) => (r.ok ? r.json() : null))
                            .then((data) => {
                              const total: number | undefined = data?.total;
                              const workspaces: Array<{ id: string; name: string; slug: string; canonicalPath?: string }> | undefined = data?.workspaces;
                              if (typeof total !== 'number' || total <= 0) return;
                              const bullets: Array<string | { label: string; href?: string }> = [];
                              bullets.push(`${total} workspaces are using this scheme`);
                              for (const w of (workspaces || []).slice(0, 8)) {
                                bullets.push({ label: `${w.name} (${w.slug})`, href: `${workspaceHref(w.id, w.canonicalPath)}/activities` });
                              }
                              setDeleteWarningBullets(bullets);
                            })
                            .catch(() => {});
                        }}
                        title={scheme._count.screens > 0 ? 'In use by screens' : 'Delete'}
                        color="#B42318"
                        disabled={scheme._count.screens > 0}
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

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModal)}
        title="Delete Field Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the field scheme name to confirm:"
        confirmPlaceholder={deleteModal?.name || ''}
        confirmButtonLabel="Delete scheme"
        warningBullets={deleteWarningBullets}
        loading={deleteLoading}
        onCancel={() => {
          setDeleteModal(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete field schemes"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'scheme' : 'schemes'}?
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete schemes"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}
