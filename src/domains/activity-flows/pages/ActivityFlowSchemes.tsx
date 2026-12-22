import { workspaceHref } from '../../../shared/routing/readable-path';
import { useEffect, useMemo, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Copy, Trash2 } from 'lucide-react';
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
import FlowSchemeEditorModal from '../components/FlowSchemeEditorModal';

type ActivityFlowSchema = {
  id: string;
  name: string;
  activityTypeScheme: {
    id: string;
    name: string;
  };
  assignments: Array<{
    id: string;
    activityType: {
      id: string;
      key: string;
      name: string;
      icon: string;
      color: string;
    };
    flow: {
      id: string;
      name: string;
      latestPublishedVersionNumber: number;
    };
  }>;
  updatedAt: string;
};

export default function ActivityFlowSchemes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [schemas, setSchemas] = useState<ActivityFlowSchema[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<ActivityFlowSchema | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<Array<string | { label: string; href?: string }>>(
    []
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSchemaId, setEditorSchemaId] = useState<string | null>(null);

  const openCreate = () => {
    setEditorSchemaId(null);
    setEditorOpen(true);
  };

  const openEdit = (id: string) => {
    setEditorSchemaId(id);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditorSchemaId(null);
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

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return schemas;
    const q = searchQuery.trim().toLowerCase();
    return schemas.filter((s) => (s.name || '').toLowerCase().includes(q));
  }, [schemas, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered);

  useEffect(() => {
    fetchSchemas();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchSchemas = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch flow schemas');

      const data = await response.json();
      setSchemas(data);
      selection.clearSelection();
    } catch (error) {
      console.error('Failed to fetch flow schemas:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClone = async (schemaId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${schemaId}/clone`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to clone flow schema');

      const cloned = await response.json();
      await fetchSchemas();
      openEdit(cloned.id);
    } catch (error) {
      console.error('Failed to clone flow schema:', error);
      showNotice({ variant: 'warning', message: 'Failed to clone flow schema' });
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;

    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${deleteModal.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete flow schema');
      }

      setDeleteModal(null);
      setDeleteWarningBullets([]);
      fetchSchemas();
    } catch (error: any) {
      console.error('Failed to delete flow schema:', error);
      showNotice({ variant: 'warning', message: error.message || 'Failed to delete flow schema' });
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
        const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 flow scheme deleted' : `${ok} flow schemes deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      await fetchSchemas();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  // Helper to render Lucide icon dynamically
  const renderIcon = (iconName?: string, size = 18, color?: string) => {
    if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
    
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
    
    return <IconComponent size={size} color={color || 'currentColor'} />;
  };

  const renderMappings = (assignments: ActivityFlowSchema['assignments']) => {
    return (
      <div style={{ fontSize: 13, color: '#344054' }}>
        {assignments.map((assignment, index) => (
          <div key={assignment.id} style={{ marginBottom: 4 }}>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: 4,
            }}>
              {renderIcon(assignment.activityType.icon, 14, assignment.activityType.color)}
              <span style={{ fontWeight: 500 }}>{assignment.activityType.name}</span>
              <span style={{ color: '#667085' }}>→</span>
              <span>{assignment.flow.name} (v{assignment.flow.latestPublishedVersionNumber})</span>
            </span>
          </div>
        ))}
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
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Flow Schemes</h2>
        <button type="button" onClick={openCreate} style={createBtnStyle}>
          <Plus size={16} />
          Create Flow Scheme
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Flow schemes map each activity type in a type scheme to a published workflow. Assign schemes to workspaces so
        activities follow the right transitions.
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
              placeholder="Search flow schemes by name..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {schemas.length === 0
            ? 'No flow schemes yet. Create one to get started.'
            : 'No flow schemes match your search.'}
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
                    aria-label="Select all flow schemes"
                  />
                </th>
                <th style={headerCellStyle}>Name</th>
                <th style={headerCellStyle}>Activity Type Scheme</th>
                <th style={headerCellStyle}>Mappings</th>
                <th style={{ ...headerCellStyle, width: 140 }}>Updated</th>
                <th style={{ ...headerCellStyle, width: 120, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((schema) => {
                const isSelected = selection.selectedIds.has(schema.id);
                return (
                <tr key={schema.id} style={{ ...rowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                  <td style={{ ...cellStyle, width: 40, padding: '10px 8px' }} onClick={(e) => e.stopPropagation()}>
                    <SettingsListCheckbox
                      checked={isSelected}
                      onChange={() => selection.toggleSelect(schema.id)}
                      aria-label={`Select ${schema.name}`}
                    />
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 500, color: '#111827' }}>{schema.name}</div>
                  </td>
                  <td style={cellStyle}>
                    <div style={{ color: '#344054' }}>{schema.activityTypeScheme.name}</div>
                  </td>
                  <td style={cellStyle}>
                    {renderMappings(schema.assignments)}
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontSize: 13, color: '#667085' }}>
                      {new Date(schema.updatedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <ActionIconButton icon={Pencil} onClick={() => openEdit(schema.id)} title="Edit" />
                      <ActionIconButton icon={Copy} onClick={() => handleClone(schema.id)} title="Clone" />
                      <ActionIconButton
                        icon={Trash2}
                        onClick={() => {
                          setDeleteModal(schema);
                          setDeleteWarningBullets([]);
                          const token = localStorage.getItem('token');
                          fetch(`${base}/api/workspace-settings/activity-flow-schemas/${schema.id}/usage`, {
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
        title="Delete Flow Scheme"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the flow scheme name to confirm:"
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
        title="Delete flow schemes"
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

      <FlowSchemeEditorModal
        isOpen={editorOpen}
        schemaId={editorSchemaId}
        onClose={closeEditor}
        onSaved={() => {
          void fetchSchemas();
        }}
      />
    </div>
  );
}
