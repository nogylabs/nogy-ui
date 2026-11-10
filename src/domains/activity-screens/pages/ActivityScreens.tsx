import { useEffect, useMemo, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Trash2, Workflow, SquareChartGantt, X } from 'lucide-react';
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

type Screen = {
  id: string;
  name: string;
  screenType: 'STANDARD' | 'TRANSITION';
  description?: string;
  fields: Array<{
    id: string;
    field: {
      id: string;
      name: string;
      isSystem: boolean;
    };
    required: boolean;
    isLocked: boolean;
  }>;
  _count: {
    assignments: number;
  };
  updatedAt: string;
};

export default function ActivityScreens() {
  const navigate = useNavigate();
  const [screens, setScreens] = useState<Screen[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<Screen | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return screens;
    const q = searchQuery.trim().toLowerCase();
    return screens.filter((s) => {
      const name = (s.name || '').toLowerCase();
      const description = (s.description || '').toLowerCase();
      return name.includes(q) || description.includes(q);
    });
  }, [screens, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered, (screen) => screen._count.assignments === 0);

  useEffect(() => {
    fetchScreens();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchScreens = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screens`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch screens');
      const data = await response.json();
      setScreens(data);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch screens:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screens/${deleteModal.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      }

      setDeleteModal(null);
      fetchScreens();
    } catch (error: any) {
      console.error('Failed to delete screen:', error);
      showNotice({ variant: 'warning', message: error.message });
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
        const response = await fetch(`${base}/api/workspace-settings/screens/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 screen deleted' : `${ok} screens deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      await fetchScreens();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const getScreenIcon = (type: string) => {
    return type === 'TRANSITION' ? <Workflow size={16} /> : <SquareChartGantt size={16} />;
  };

  if (loading) {
    return <div style={{ fontSize: 14, color: '#667085' }}>Loading...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Screens</h2>
        <button type="button" onClick={() => navigate('/settings/activity-screens/new')} style={createBtnStyle}>
          <Plus size={16} />
          Create Screen
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Screens define field layouts for creating and editing activities. Standard and transition screens can be linked
        from screen schemes; screens in use cannot be deleted.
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
              placeholder="Search screens by name or description..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {screens.length === 0
            ? 'No activity screens yet. Create one to get started.'
            : 'No screens match your search.'}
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
                    aria-label="Select all screens"
                  />
                </th>
                <th style={{ ...headerCellStyle, width: 60 }}>Type</th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Fields</th>
                <th style={{ ...headerCellStyle, width: 120 }}>Updated</th>
                <th style={{ ...headerCellStyle, width: 100, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((screen) => {
                const isSelected = selection.selectedIds.has(screen.id);
                const canSelect = selection.isSelectable(screen);
                return (
                <tr key={screen.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      disabled={!canSelect}
                      onChange={() => selection.toggleSelect(screen.id)}
                      aria-label={`Select ${screen.name}`}
                    />
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <div style={{ color: '#667085', display: 'flex', justifyContent: 'center' }}>
                      {getScreenIcon(screen.screenType)}
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{screen.name}</div>
                    {screen.description && (
                      <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
                        {screen.description}
                      </div>
                    )}
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {screen.fields.length} fields
                      {screen.fields.filter(f => f.isLocked).length > 0 && (
                        <span style={{ color: '#10B981', marginLeft: 8 }}>
                          ({screen.fields.filter(f => f.isLocked).length} locked)
                        </span>
                      )}
                    </div>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {new Date(screen.updatedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => navigate(`/settings/activity-screens/${screen.id}`)} title="Edit" />
                      <ActionIconButton icon={Trash2} onClick={() => setDeleteModal(screen)} title={screen._count.assignments > 0 ? 'In use' : 'Delete'} color="#B42318" disabled={screen._count.assignments > 0} />
                    </div>
                  </td>
                </tr>
              );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete Modal */}
      {deleteModal && (
        <div style={overlayStyle} onClick={() => setDeleteModal(null)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>Delete Screen</h3>
              <button onClick={() => setDeleteModal(null)} style={closeBtnStyle}>
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: 14, color: '#344054', marginBottom: 24 }}>
              Are you sure you want to delete <strong>"{deleteModal.name}"</strong>?
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setDeleteModal(null)} style={cancelBtnStyle}>
                Cancel
              </button>
              <button onClick={handleDelete} style={deleteBtnStyle}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity screens"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'screen' : 'screens'}?
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete screens"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 24, width: '90%', maxWidth: 480, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', display: 'flex', alignItems: 'center' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const deleteBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#B42318', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
