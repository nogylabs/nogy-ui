import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { Plus, X } from 'lucide-react';
import FieldFormModal from '../components/FieldFormModal';
import type { FieldDefinition } from '../components/FieldFormModal';
import FieldOptionsModal from '../components/FieldOptionsModal';
import FieldsTable from '../components/FieldsTable';
import ConfirmDeleteModal, { type ConfirmDeleteWarningBullet } from '../../../shared/components/ConfirmDeleteModal';

export default function ActivityFields() {
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [editModal, setEditModal] = useState<FieldDefinition | null>(null);
  const [deleteModal, setDeleteModal] = useState<FieldDefinition | null>(null);
  const [deleteWarningBullets, setDeleteWarningBullets] = useState<ConfirmDeleteWarningBullet[]>([]);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deactivateModal, setDeactivateModal] = useState<FieldDefinition | null>(null);
  const [optionsModal, setOptionsModal] = useState<FieldDefinition | null>(null);

  useEffect(() => {
    fetchFields();
  }, []);

  const fetchFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch fields');
      const data = await response.json();
      setFields(data);
    } catch (error) {
      console.error('Failed to fetch fields:', error);
    } finally {
      setLoading(false);
    }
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
      fetchFields();
    } catch (error: any) {
      console.error('Failed to delete field:', error);
      alert(error.message);
    } finally {
      setDeleteLoading(false);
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
      fetchFields();
    } catch (error) {
      console.error('Failed to update field status:', error);
      alert('Failed to update field status');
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
      fetchFields();
    } catch (error) {
      console.error('Failed to activate field:', error);
      alert('Failed to activate field');
    }
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: 14, color: '#667085' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>Activity Fields</h2>
          <p style={{ fontSize: 14, color: '#667085' }}>
            Define custom data fields for activities (text, numbers, dates, dropdowns, user pickers)
          </p>
        </div>
        <button onClick={() => setCreateModal(true)} style={createBtnStyle}>
          <Plus size={16} />
          Create Field
        </button>
      </div>

      <FieldsTable
        fields={fields}
        onEdit={setEditModal}
        onDelete={(f) => {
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
        }}
        onDeactivate={setDeactivateModal}
        onActivate={handleActivate}
        onManageOptions={setOptionsModal}
      />

      {(createModal || editModal) && (
        <FieldFormModal
          field={editModal}
          onClose={() => { setCreateModal(false); setEditModal(null); }}
          onSave={() => { setCreateModal(false); setEditModal(null); fetchFields(); }}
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

      {deactivateModal && (
        <DeactivateFieldModal field={deactivateModal} onClose={() => setDeactivateModal(null)} onConfirm={handleDeactivate} />
      )}

      {optionsModal && (
        <FieldOptionsModal field={optionsModal} onClose={() => setOptionsModal(null)} />
      )}
    </div>
  );
}

function DeactivateFieldModal({ field, onClose, onConfirm }: { field: FieldDefinition; onClose: () => void; onConfirm: () => void }) {
  const isActive = field.settings?.isActive !== false;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>{isActive ? 'Deactivate Field' : 'Activate Field'}</h3>
          <button onClick={onClose} style={closeBtnStyle}><X size={20} /></button>
        </div>
        <p style={{ fontSize: 14, color: '#344054', marginBottom: 24 }}>
          {isActive ? (
            <>
              Are you sure you want to deactivate <strong>"{field.name}"</strong>?
              <br /><br />
              Deactivated fields will not be available for new field schemes or screens,
              but existing usage will remain intact.
            </>
          ) : (
            <>Activate <strong>"{field.name}"</strong>?</>
          )}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={cancelBtnStyle}>Cancel</button>
          <button onClick={onConfirm} style={saveBtnStyle}>{isActive ? 'Deactivate' : 'Activate'}</button>
        </div>
      </div>
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: '24px 32px' };
const headerStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 };
const createBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', background: '#111827', color: '#fff', border: 'none', borderRadius: 6, fontSize: 14, fontWeight: 500, cursor: 'pointer' };

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: '#fff', borderRadius: 12, padding: 24, width: '90%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', display: 'flex', alignItems: 'center' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, color: '#344054', marginBottom: 6 };
const inputStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: '#fff', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const deleteBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#B42318', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
