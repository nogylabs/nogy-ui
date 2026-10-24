import { useEffect, useState } from 'react';
import { Ban, Copy, Edit, Link2, Plus, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import {
  deleteForm,
  disableForm,
  duplicateForm,
  getForm,
  listForms,
} from '../api/forms.api';
import FormBuilderModal, { emptyDraft, toDraft } from './FormBuilderModal';
import type { FormDraft } from '../api/forms.api';

function renderIcon(iconName?: string | null, color?: string | null) {
  const IconComponent = iconName ? (LucideIcons as any)[iconName] : null;
  if (!IconComponent) return <span style={{ fontSize: 18 }}>📋</span>;
  return <IconComponent size={20} color={color || '#667085'} />;
}

export default function FormsAdminTable({
  workspaceId,
  showWorkspace = false,
  readOnly = false,
}: {
  workspaceId?: string;
  showWorkspace?: boolean;
  readOnly?: boolean;
}) {
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<FormDraft | null>(null);
  const [editingWorkspaceId, setEditingWorkspaceId] = useState('');
  const [removing, setRemoving] = useState<any | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function reload() {
    const result = await listForms(workspaceId);
    setForms(result.forms);
  }

  useEffect(() => {
    setLoading(true);
    void reload()
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load forms'))
      .finally(() => setLoading(false));
  }, [workspaceId]);

  async function openEditor(formId: string, formWorkspaceId: string) {
    const result = await getForm(formId);
    setEditingWorkspaceId(formWorkspaceId);
    setEditing(toDraft(result.form));
  }

  if (loading) return <div style={{ padding: 20 }}>Loading forms...</div>;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Forms</h2>
        {workspaceId && !readOnly ? (
          <button type="button" onClick={() => { setEditingWorkspaceId(workspaceId); setEditing(emptyDraft()); }} style={createBtnStyle}>
            <Plus size={16} />
            <span>Add Form</span>
          </button>
        ) : null}
      </div>
      {error ? <div style={{ color: '#B42318', marginBottom: 12 }}>{error}</div> : null}
      <div style={tableContainerStyle}>
        <table style={tableStyle}>
          <thead>
            <tr style={headerRowStyle}>
              <th style={headerCellStyle}>Type</th>
              <th style={headerCellStyle}>Name</th>
              {showWorkspace ? <th style={headerCellStyle}>Workspace</th> : null}
              <th style={headerCellStyle}>Access</th>
              <th style={headerCellStyle}>Status</th>
              <th style={headerCellStyle}>Submissions</th>
              <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {forms.length === 0 ? (
              <tr>
                <td colSpan={showWorkspace ? 7 : 6} style={{ ...cellStyle, color: '#667085' }}>No forms yet.</td>
              </tr>
            ) : null}
            {forms.map((form) => (
              <tr key={form.id} style={rowStyle}>
                <td style={{ ...cellStyle, textAlign: 'center' }}>
                  <div style={{ display: 'inline-flex' }} title={form.activityType?.name}>
                    {renderIcon(form.activityType?.icon, form.activityType?.color)}
                  </div>
                </td>
                <td style={cellStyle}>
                  <div>{form.name}</div>
                  <code style={{ fontSize: 12, color: '#667085' }}>{form.code}</code>
                </td>
                {showWorkspace ? <td style={cellStyle}>{form.workspace?.name}</td> : null}
                <td style={cellStyle}>{form.access}</td>
                <td style={cellStyle}>{form.status}</td>
                <td style={cellStyle}>{form._count?.submissions ?? 0}</td>
                <td style={{ ...cellStyle, textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <ActionIconButton
                      icon={Edit}
                      title="Edit"
                      onClick={() => void openEditor(form.id, form.workspace?.id || workspaceId || '').catch((err) => setError(err.message))}
                    />
                    <ActionIconButton
                      icon={Link2}
                      title="Copy link"
                      disabled={form.status !== 'PUBLISHED'}
                      onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/form/${form.code}`)}
                    />
                    {!readOnly ? (
                      <ActionIconButton icon={Copy} title="Duplicate" onClick={() => void duplicateForm(form.id).then(() => reload()).catch((err) => setError(err.message))} />
                    ) : null}
                    {!readOnly ? (
                      <ActionIconButton icon={Ban} title="Disable" onClick={() => void disableForm(form.id).then(() => reload()).catch((err) => setError(err.message))} />
                    ) : null}
                    {!readOnly ? (
                      <ActionIconButton icon={Trash2} title="Delete" color="#B42318" onClick={() => setRemoving(form)} />
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && editingWorkspaceId ? (
        <FormBuilderModal
          workspaceId={editingWorkspaceId}
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => void reload()}
        />
      ) : null}
      <ConfirmDeleteModal
        isOpen={Boolean(removing)}
        title="Delete Form"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Are you sure you want to delete <strong>"{removing?.name}"</strong>? {removing?._count?.submissions ?? 0} activities keep their form code.
          </p>
        }
        itemLabel={removing?.name || ''}
        confirmLabel="Type the form name to confirm:"
        confirmPlaceholder={removing?.name || ''}
        confirmButtonLabel="Delete form"
        loading={deleteLoading}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (!removing) return;
          setDeleteLoading(true);
          void deleteForm(removing.id)
            .then(() => { setRemoving(null); return reload(); })
            .catch((err) => setError(err.message))
            .finally(() => setDeleteLoading(false));
        }}
      />
    </div>
  );
}

const createBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, padding: '10px 16px', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer' };
const tableContainerStyle: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 12, overflow: 'hidden', background: '#fff' };
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const headerRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const headerCellStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.5px' };
const rowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0' };
const cellStyle: React.CSSProperties = { padding: '12px 16px', fontSize: 14, color: '#344054' };
