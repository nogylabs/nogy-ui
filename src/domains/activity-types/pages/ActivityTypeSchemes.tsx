import { workspaceHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Edit, Trash2, Copy } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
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
import TypeSchemeEditorModal from '../components/TypeSchemeEditorModal';

type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon?: string;
  color?: string;
};

type ActivityTypeAssignment = {
  id: string;
  type: ActivityType;
  orderIndex: number;
};

type ActivityTypeSchemeLevel = {
  id: string;
  level: number;
  assignments: ActivityTypeAssignment[];
};

type ActivityTypeScheme = {
  id: string;
  name: string;
  description?: string;
  isDefault: boolean;
  createdAt: string;
  levels?: ActivityTypeSchemeLevel[];
  _count?: {
    workspaces: number;
  };
};

export default function ActivityTypeSchemes() {
  const [schemes, setSchemes] = useState<ActivityTypeScheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteScheme, setDeleteScheme] = useState<ActivityTypeScheme | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSchemeId, setEditorSchemeId] = useState<string | null>(null);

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
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes`, { credentials: 'include' });
      const data = await response.json();
      setSchemes(Array.isArray(data) ? data : []);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch schemes:', error);
      setSchemes([]);
    } finally {
      setLoading(false);
    }
  };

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
    if (searchParams.has('edit') || searchParams.has('create')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      next.delete('create');
      setSearchParams(next, { replace: true });
    }
  };

  useEffect(() => {
    const editId = searchParams.get('edit');
    if (editId) {
      openEdit(editId);
      return;
    }
    if (searchParams.get('create') === '1') {
      openCreate();
    }
  }, [searchParams]);

  const handleCreate = () => openCreate();

  const handleEdit = (scheme: ActivityTypeScheme) => openEdit(scheme.id);

  const handleClone = async (scheme: ActivityTypeScheme) => {
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${scheme.id}/clone`, {
        method: 'POST',
        credentials: 'include',
        headers,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to clone scheme' });
        return;
      }

      const cloned = await response.json();
      await fetchSchemes();
      openEdit(cloned.id);
    } catch (error) {
      console.error('Clone scheme error:', error);
      showNotice({ variant: 'warning', message: 'Failed to clone scheme' });
    }
  };

  const handleDelete = async () => {
    if (!deleteScheme) return;

    try {
      setDeleteLoading(true);
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${deleteScheme.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        showNotice({ variant: 'warning', message: data?.message || 'Failed to delete scheme' });
        return;
      }

      setDeleteScheme(null);
      setDeleteWarningBullets([]);
      fetchSchemes();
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
        const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${item.id}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 scheme deleted' : `${ok} schemes deleted`,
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

  const renderIcon = (iconName?: string, color?: string) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return null;
    return <IconComponent size={14} style={{ color: color || '#667085' }} />;
  };

  const renderHierarchy = (scheme: ActivityTypeScheme) => {
    if (!scheme.levels || scheme.levels.length === 0) {
      return <span style={{ color: '#98A2B3', fontSize: 13 }}>No types</span>;
    }

    // Reverse levels to show highest level first (top), lowest level last (bottom)
    const reversedLevels = [...scheme.levels].reverse();

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {reversedLevels.map((level) => {
          if (level.assignments.length === 0) return null;
          
          return (
            <div key={level.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <span style={{ fontWeight: 600, color: '#667085', minWidth: 24 }}>L{level.level}:</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                {level.assignments.map((assignment, idx) => (
                  <div key={assignment.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    {renderIcon(assignment.type.icon, assignment.type.color)}
                    <span style={{ color: '#344054' }}>{assignment.type.name}</span>
                    {idx < level.assignments.length - 1 && <span style={{ color: '#D0D5DD' }}>,</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading activity type schemes...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Type Schemes</h2>
        <button type="button" onClick={handleCreate} style={createBtnStyle}>
          <Plus size={16} />
          <span>Create Scheme</span>
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Activity type schemes define which activity types are available in a workspace and their hierarchy. Schemes
        can be assigned to workspaces; deleting a scheme in use may require reassignment first.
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
              placeholder="Search schemes by name or description..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {schemes.length === 0
            ? 'No activity type schemes yet. Create one to get started.'
            : 'No schemes match your search.'}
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
                    aria-label="Select all schemes"
                  />
                </th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Description</th>
                <th style={headerCellStyle}>Activity Types</th>
                <th style={headerCellStyle}>Workspaces</th>
                <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((scheme) => {
                const isSelected = selection.selectedIds.has(scheme.id);
                return (
                  <tr key={scheme.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                    <td
                      style={{ ...cellStyle, width: 40, padding: '10px 8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SettingsListCheckbox
                        checked={isSelected}
                        onChange={() => selection.toggleSelect(scheme.id)}
                        aria-label={`Select ${scheme.name}`}
                      />
                    </td>
                    <td style={cellStyle}>
                      <div style={{ fontWeight: 500 }}>{scheme.name}</div>
                    </td>
                    <td style={cellStyle}>{scheme.description || '—'}</td>
                    <td style={cellStyle}>{renderHierarchy(scheme)}</td>
                    <td style={cellStyle}>{scheme._count?.workspaces || 0}</td>
                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <ActionIconButton icon={Edit} onClick={() => handleEdit(scheme)} title="Edit scheme" />
                        <ActionIconButton icon={Copy} onClick={() => handleClone(scheme)} title="Clone scheme" />
                        <ActionIconButton
                          icon={Trash2}
                          onClick={() => {
                            setDeleteScheme(scheme);
                            setDeleteWarningBullets([]);
                            const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
                            fetch(`${base}/api/workspace-settings/activity-schemes/${scheme.id}/usage`, {
                              credentials: 'include',
                            })
                              .then((r) => (r.ok ? r.json() : null))
                              .then((data) => {
                                const total: number | undefined = data?.total;
                                const workspaces:
                                  | Array<{ id: string; name: string; slug: string; canonicalPath?: string }>
                                  | undefined = data?.workspaces;
                                if (typeof total !== 'number' || total <= 0) return;
                                const bullets: Array<string | { label: string; href?: string }> = [];
                                bullets.push(`${total} workspaces are using this scheme`);
                                for (const w of (workspaces || []).slice(0, 8)) {
                                  bullets.push({
                                    label: `${w.name} (${w.slug})`,
                                    href: `${workspaceHref(w.id, w.canonicalPath)}/activities`,
                                  });
                                }
                                setDeleteWarningBullets(bullets);
                              })
                              .catch(() => {});
                          }}
                          title="Delete scheme"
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
        isOpen={Boolean(deleteScheme)}
        title="Delete Activity Type Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteScheme?.name}"</strong>?
          </p>
        }
        itemLabel={deleteScheme?.name || ''}
        confirmLabel="Type the scheme name to confirm:"
        confirmPlaceholder={deleteScheme?.name || ''}
        confirmButtonLabel="Delete scheme"
        warningBullets={deleteWarningBullets}
        loading={deleteLoading}
        onCancel={() => {
          setDeleteScheme(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity type schemes"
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

      <TypeSchemeEditorModal
        isOpen={editorOpen}
        schemeId={editorSchemeId}
        onClose={closeEditor}
        onSaved={() => {
          void fetchSchemes();
        }}
      />
    </div>
  );
}

