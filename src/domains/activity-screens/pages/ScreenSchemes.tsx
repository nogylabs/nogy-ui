import { workspaceHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { Plus, Pencil, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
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
import ScreenSchemeEditorModal from '../components/ScreenSchemeEditorModal';

type ScreenScheme = {
  id: string;
  name: string;
  activityTypeScheme: { id: string; name: string };
  fieldScheme: { id: string; name: string };
  assignments: Array<{
    id: string;
    activityType: { id: string; key: string; name: string; icon: string; color: string };
    screen: { id: string; name: string; screenType: string };
  }>;
  updatedAt: string;
  _count?: {
    Workspace: number;
  };
};

export default function ScreenSchemes() {
  const [schemes, setSchemes] = useState<ScreenScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<ScreenScheme | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSchemeId, setEditorSchemeId] = useState<string | null>(null);

  const openCreate = () => {
    setEditorSchemeId(null);
    setEditorOpen(true);
  };

  const openEdit = (id: string) => {
    setEditorSchemeId(id);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditorSchemeId(null);
  };

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return schemes;
    const q = searchQuery.trim().toLowerCase();
    return schemes.filter((s) => (s.name || '').toLowerCase().includes(q));
  }, [schemes, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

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
      const response = await fetch(`${base}/api/workspace-settings/screen-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setSchemes(data);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch schemes');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screen-schemes/${deleteModal.id}`, {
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
        const response = await fetch(`${base}/api/workspace-settings/screen-schemes/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 screen scheme deleted' : `${ok} screen schemes deleted`,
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

  const renderIcon = (iconName: string, size = 10, color?: string) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    return IconComponent ? <IconComponent size={size} style={{ color: color || '#667085' }} /> : null;
  };

  if (loading) {
    return <div style={{ color: '#667085' }}>Loading...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Screen Schemes</h2>
        <button type="button" onClick={openCreate} style={createBtnStyle}>
          <Plus size={16} />
          Create Screen Scheme
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Screen schemes link type and field schemes, then map each activity type to a screen. Assign them to workspaces
        so create and edit forms use the right layout.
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
              placeholder="Search screen schemes by name..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {schemes.length === 0
            ? 'No screen schemes yet. Create one to get started.'
            : 'No screen schemes match your search.'}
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
                    aria-label="Select all screen schemes"
                  />
                </th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Linked Schemes</th>
                <th style={headerCellStyle}>Mappings</th>
                <th style={headerCellStyle}>Workspaces</th>
                <th style={{ ...headerCellStyle, width: 100, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((scheme) => {
                const isSelected = selection.selectedIds.has(scheme.id);
                return (
                <tr key={scheme.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      onChange={() => selection.toggleSelect(scheme.id)}
                      aria-label={`Select ${scheme.name}`}
                    />
                  </td>
                  <td style={cellStyle}><div style={{ fontWeight: 500 }}>{scheme.name}</div></td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#344054' }}>
                      <div style={{ marginBottom: 2 }}>
                        <span style={{ fontWeight: 500, color: '#667085' }}>Type</span>
                        <span style={{ color: '#667085', margin: '0 8px' }}>→</span>
                        <span>{scheme.activityTypeScheme.name}</span>
                      </div>
                      <div>
                        <span style={{ fontWeight: 500, color: '#667085' }}>Field</span>
                        <span style={{ color: '#667085', margin: '0 8px' }}>→</span>
                        <span>{scheme.fieldScheme.name}</span>
                      </div>
                    </div>
                  </td>
                  <td style={cellStyle}>
                    {scheme.assignments.map(a => (
                      <div key={a.id} style={{ fontSize: 12, marginBottom: 2 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {renderIcon(a.activityType.icon, 14, a.activityType.color)}
                          {a.activityType.name} → {a.screen.name}
                        </span>
                      </div>
                    ))}
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 14, color: '#344054', fontWeight: 500 }}>
                      {scheme._count?.Workspace || 0}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => openEdit(scheme.id)} title="Edit" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(scheme);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/screen-schemes/${scheme.id}/usage`, {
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

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModal)}
        title="Delete Screen Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the screen scheme name to confirm:"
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
        title="Delete screen schemes"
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

      <ScreenSchemeEditorModal
        isOpen={editorOpen}
        schemeId={editorSchemeId}
        onClose={closeEditor}
        onSaved={() => {
          void fetchSchemes();
          closeEditor();
        }}
      />
    </div>
  );
}

