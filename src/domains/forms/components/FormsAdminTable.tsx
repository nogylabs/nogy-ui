import { useEffect, useMemo, useState } from 'react';
import { Ban, Copy, Edit, FilePenLine, FileText, Filter, Link2, Plus, Search, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import {
  settingsCellStyle as cellStyle,
  settingsCreateBtnStyle as createBtnStyle,
  settingsHeaderCellStyle as headerCellStyle,
  settingsHeaderRowStyle as headerRowStyle,
  settingsRowStyle as rowStyle,
  settingsTableContainerStyle as tableContainerStyle,
  settingsTableStyle as tableStyle,
} from '../../../shared/components/settings/settingsTableStyles';
import {
  deleteForm,
  disableForm,
  duplicateForm,
  enableForm,
  getForm,
  listForms,
} from '../api/forms.api';
import FormBuilderModal, { emptyDraft, toDraft } from './FormBuilderModal';
import type { FormDraft } from '../api/forms.api';

type FormStatusTab = 'ALL' | 'DRAFT' | 'PUBLISHED' | 'DISABLED';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<FormStatusTab>(showWorkspace ? 'ALL' : 'PUBLISHED');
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

  const searchedForms = useMemo(() => {
    if (!searchQuery.trim()) return forms;
    const q = searchQuery.trim().toLowerCase();
    return forms.filter((form) => {
      const name = String(form.name || '').toLowerCase();
      const code = String(form.code || '').toLowerCase();
      const ws = String(form.workspace?.name || '').toLowerCase();
      const access = String(form.access || '').toLowerCase();
      const status = String(form.status || '').toLowerCase();
      return name.includes(q) || code.includes(q) || ws.includes(q) || access.includes(q) || status.includes(q);
    });
  }, [forms, searchQuery]);

  const tabCounts = useMemo(
    () => ({
      ALL: searchedForms.length,
      DRAFT: searchedForms.filter((f) => f.status === 'DRAFT').length,
      PUBLISHED: searchedForms.filter((f) => f.status === 'PUBLISHED').length,
      DISABLED: searchedForms.filter((f) => f.status === 'DISABLED').length,
    }),
    [searchedForms],
  );

  const filtered = useMemo(() => {
    if (statusTab === 'ALL') return searchedForms;
    return searchedForms.filter((f) => f.status === statusTab);
  }, [searchedForms, statusTab]);

  const pager = useClientTablePage(filtered);

  async function openEditor(formId: string, formWorkspaceId: string) {
    const result = await getForm(formId);
    setEditingWorkspaceId(formWorkspaceId);
    setEditing(toDraft(result.form));
  }

  if (loading) return <div style={{ padding: 20 }}>Loading forms...</div>;

  const canCreateHere = Boolean(workspaceId) && !readOnly;
  const title = showWorkspace ? 'Forms' : 'Forms';
  const description = showWorkspace
    ? 'Instance-wide view of workspace forms. Forms are created and published from each workspace — this page is for discovery and administration only.'
    : 'Create and manage forms for this workspace. Published forms can be shared via public link.';

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>{title}</h2>
        {canCreateHere ? (
          <button
            type="button"
            onClick={() => {
              setEditingWorkspaceId(workspaceId!);
              setEditing(emptyDraft());
            }}
            style={createBtnStyle}
          >
            <Plus size={16} />
            <span>Add Form</span>
          </button>
        ) : null}
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        {description}
      </div>

      {error ? <div style={{ color: '#B42318', marginBottom: 12 }}>{error}</div> : null}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 520 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search forms by name, code, or workspace..."
            style={searchInputStyle}
          />
        </div>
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
          leading={
            <SegmentedTabs<FormStatusTab>
              aria-label="Form status"
              value={statusTab}
              onChange={setStatusTab}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'DRAFT', label: 'Draft', icon: FilePenLine, count: tabCounts.DRAFT },
                { value: 'PUBLISHED', label: 'Published', icon: FileText, count: tabCounts.PUBLISHED },
                { value: 'DISABLED', label: 'Disabled', icon: Ban, count: tabCounts.DISABLED },
              ]}
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          No forms in this view. Try another tab or clear the search filter.
        </div>
      ) : (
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
              {pager.pageItems.map((form) => (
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
                        onClick={() =>
                          void openEditor(form.id, form.workspace?.id || workspaceId || '').catch((err) =>
                            setError(err.message),
                          )
                        }
                      />
                      <ActionIconButton
                        icon={Link2}
                        title="Copy link"
                        disabled={form.status !== 'PUBLISHED'}
                        onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/form/${form.code}`)}
                      />
                      {!readOnly ? (
                        <ActionIconButton
                          icon={Copy}
                          title="Duplicate"
                          onClick={() =>
                            void duplicateForm(form.id)
                              .then(() => reload())
                              .catch((err) => setError(err.message))
                          }
                        />
                      ) : null}
                      {!readOnly && form.status === 'PUBLISHED' ? (
                        <ActionIconButton
                          icon={ToggleRight}
                          title="Disable"
                          color="#10B981"
                          onClick={() =>
                            void disableForm(form.id)
                              .then(() => reload())
                              .catch((err) => setError(err.message))
                          }
                        />
                      ) : null}
                      {!readOnly && form.status === 'DISABLED' ? (
                        <ActionIconButton
                          icon={ToggleLeft}
                          title="Enable"
                          color="#98A2B3"
                          onClick={() =>
                            void enableForm(form.id)
                              .then(() => reload())
                              .catch((err) => setError(err.message))
                          }
                        />
                      ) : null}
                      {!readOnly ? (
                        <ActionIconButton
                          icon={Trash2}
                          title="Delete"
                          color="#B42318"
                          onClick={() => setRemoving(form)}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
            Are you sure you want to delete <strong>"{removing?.name}"</strong>? {removing?._count?.submissions ?? 0}{' '}
            activities keep their form code.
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
            .then(() => {
              setRemoving(null);
              return reload();
            })
            .catch((err) => setError(err.message))
            .finally(() => setDeleteLoading(false));
        }}
      />
    </div>
  );
}

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};
