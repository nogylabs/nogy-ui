import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import FieldFormModal from '../components/FieldFormModal';
import type { FieldDefinition } from '../components/FieldFormModal';
import FieldOptionsModal from '../components/FieldOptionsModal';
import FieldsTable from '../components/FieldsTable';
import ConfirmDeleteModal, { type ConfirmDeleteWarningBullet } from '../../../shared/components/ConfirmDeleteModal';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import SettingsListSearchLeading from '../../../shared/components/settings/SettingsListSearchLeading';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { useSettingsListSelection } from '../../../shared/components/settings/useSettingsListSelection';
import { settingsCreateBtnStyle as createBtnStyle } from '../../../shared/components/settings/settingsTableStyles';
import { showToast } from '../../../shared/components/toast';
import { showNotice } from '../../../shared/components/notice';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

const isFieldSelectable = (field: FieldDefinition) =>
  !field.isSystem && !(field._count && field._count.values > 0);

export default function ActivityFields() {
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [createModal, setCreateModal] = useState(false);
  const [editModal, setEditModal] = useState<FieldDefinition | null>(null);
  const [deleteModal, setDeleteModal] = useState<FieldDefinition | null>(null);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<ConfirmDeleteWarningBullet[]>([]);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deactivateModal, setDeactivateModal] = useState<FieldDefinition | null>(null);
  const [optionsModal, setOptionsModal] = useState<FieldDefinition | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return fields;
    const q = searchQuery.trim().toLowerCase();
    return fields.filter((f) => {
      const name = (f.name || '').toLowerCase();
      const key = (f.key || '').toLowerCase();
      const type = (f.type || '').toLowerCase();
      const uiHint = (f.uiHint || '').toLowerCase();
      return name.includes(q) || key.includes(q) || type.includes(q) || uiHint.includes(q);
    });
  }, [fields, searchQuery]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered, isFieldSelectable);

  useEffect(() => {
    void fetchFields();
  }, []);

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when filter data changes
  }, [filtered.length, searchQuery]);

  const fetchFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch fields');
      const data = await response.json();
      setFields(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to fetch fields:', error);
      setFields([]);
    } finally {
      setLoading(false);
    }
  };

  const loadDeleteUsage = (f: FieldDefinition) => {
    setDeleteModal(f);
    setDeleteWarningBullets([]);
    const token = localStorage.getItem('token');
    fetch(`${base}/api/workspace-settings/fields/${f.id}/usage`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const bullets: ConfirmDeleteWarningBullet[] = [];
        if (Array.isArray(data.fieldSchemes) && data.fieldSchemes.length > 0) {
          bullets.push(`${data.fieldSchemes.length} Activity Field Schemes include this field`);
          data.fieldSchemes.slice(0, 8).forEach((s: any) => {
            if (s?.id && s?.name) bullets.push({ label: s.name, href: `/settings/activity-field-schemes/${s.id}` });
          });
        }
        if (Array.isArray(data.screens) && data.screens.length > 0) {
          bullets.push(`${data.screens.length} Activity Screens include this field`);
          data.screens.slice(0, 8).forEach((s: any) => {
            if (s?.id && s?.name) bullets.push({ label: s.name, href: `/settings/activity-screens/${s.id}` });
          });
        }
        setDeleteWarningBullets(bullets);
      })
      .catch(() => {});
  };

  const handleDelete = async () => {
    if (!deleteModal) return;
    try {
      setDeleteLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields/${deleteModal.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to delete field');
      }
      setDeleteModal(null);
      setDeleteWarningBullets([]);
      await fetchFields();
    } catch (error: any) {
      console.error('Failed to delete field:', error);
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
        const response = await fetch(`${base}/api/workspace-settings/fields/${item.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'yellow',
          message: ok === 1 ? '1 field deleted' : `${ok} fields deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      selection.clearSelection();
      await fetchFields();
    } catch {
      showToast({ variant: 'red', message: 'Network error. Please try again.' });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateModal) return;
    try {
      const token = localStorage.getItem('token');
      const isActive = deactivateModal.settings?.isActive !== false;
      const endpoint = isActive ? 'deactivate' : 'activate';
      const response = await fetch(`${base}/api/workspace-settings/fields/${deactivateModal.id}/${endpoint}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to update field status');
      setDeactivateModal(null);
      await fetchFields();
    } catch (error) {
      console.error('Failed to update field status:', error);
      showNotice({ variant: 'warning', message: 'Failed to update field status' });
    }
  };

  const handleActivate = async (fieldId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields/${fieldId}/activate`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to activate field');
      await fetchFields();
    } catch (error) {
      console.error('Failed to activate field:', error);
      showNotice({ variant: 'warning', message: 'Failed to activate field' });
    }
  };

  if (loading) {
    return <div style={{ fontSize: 14, color: '#667085' }}>Loading activity fields...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Activity Fields</h2>
        <button type="button" onClick={() => setCreateModal(true)} style={createBtnStyle}>
          <Plus size={16} />
          <span>Create Field</span>
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Define custom data fields for activities (text, numbers, dates, dropdowns, user pickers). System fields
        cannot be deleted; custom fields in use may need scheme or screen cleanup first.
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
              placeholder="Search fields by name, key, type, or UI hint..."
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {fields.length === 0 ? 'No activity fields yet. Create one to get started.' : 'No fields match your search.'}
        </div>
      ) : (
        <FieldsTable
          fields={pager.pageItems}
          selection={{
            headerCheckboxRef: selection.headerCheckboxRef,
            allSelectableSelected: selection.allSelectableSelected,
            toggleSelectAll: selection.toggleSelectAll,
            selectedIds: selection.selectedIds,
            toggleSelect: selection.toggleSelect,
            isSelectable: isFieldSelectable,
          }}
          onEdit={setEditModal}
          onDelete={loadDeleteUsage}
          onDeactivate={setDeactivateModal}
          onActivate={handleActivate}
          onManageOptions={setOptionsModal}
        />
      )}

      {(createModal || editModal) && (
        <FieldFormModal
          field={editModal}
          onClose={() => {
            setCreateModal(false);
            setEditModal(null);
          }}
          onSave={() => {
            setCreateModal(false);
            setEditModal(null);
            void fetchFields();
          }}
        />
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteModal)}
        title="Delete Field"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{deleteModal?.name}"</strong>?
          </p>
        }
        itemLabel={deleteModal?.name || ''}
        confirmLabel="Type the field name to confirm:"
        confirmPlaceholder={deleteModal?.name || ''}
        warningBullets={deleteWarningBullets}
        confirmButtonLabel="Delete field"
        loading={deleteLoading}
        onCancel={() => {
          setDeleteModal(null);
          setDeleteWarningBullets([]);
        }}
        onConfirm={handleDelete}
      />

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete activity fields"
        message={
          <p style={{ margin: '12px 0 0', color: '#344054' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected{' '}
            {bulkDeleteCount === 1 ? 'field' : 'fields'}? This action cannot be undone.
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete fields"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />

      {deactivateModal && (
        <DeactivateFieldModal
          field={deactivateModal}
          onClose={() => setDeactivateModal(null)}
          onConfirm={handleDeactivate}
        />
      )}

      {optionsModal && <FieldOptionsModal field={optionsModal} onClose={() => setOptionsModal(null)} />}
    </div>
  );
}

function DeactivateFieldModal({
  field,
  onClose,
  onConfirm,
}: {
  field: FieldDefinition;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const isActive = field.settings?.isActive !== false;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>{isActive ? 'Deactivate Field' : 'Activate Field'}</h3>
          <button type="button" onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>
        <p style={{ fontSize: 14, color: '#344054', marginBottom: 24 }}>
          {isActive ? (
            <>
              Are you sure you want to deactivate <strong>"{field.name}"</strong>?
              <br />
              <br />
              Deactivated fields will not be available for new field schemes or screens, but existing usage will
              remain intact.
            </>
          ) : (
            <>
              Activate <strong>"{field.name}"</strong>?
            </>
          )}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} style={cancelBtnStyle}>
            Cancel
          </button>
          <button type="button" onClick={onConfirm} style={saveBtnStyle}>
            {isActive ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  background: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
};
const modalStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: 24,
  width: '90%',
  maxWidth: 600,
  maxHeight: '90vh',
  overflowY: 'auto',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
};
const modalHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 24,
};
const closeBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 4,
  color: '#667085',
  display: 'flex',
  alignItems: 'center',
};
const cancelBtnStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
  color: '#344054',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
const saveBtnStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: 'none',
  borderRadius: 6,
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};
