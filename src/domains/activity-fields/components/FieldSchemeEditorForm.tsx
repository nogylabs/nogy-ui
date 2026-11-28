import { useCallback, useEffect, useState, type ReactNode } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { ArrowLeft } from 'lucide-react';
import { DragEndEvent } from '@dnd-kit/core';
import AvailableFieldsPanel from '../components/AvailableFieldsPanel';
import SelectedFieldsPanel from '../components/SelectedFieldsPanel';
import FeedbackModal, { type FeedbackModalVariant } from '../../../shared/components/FeedbackModal';
import ConfigurationEditorModal from '../../../shared/components/settings/ConfigurationEditorModal';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type FieldDefinition = {
  id: string;
  key: string;
  name: string;
  type: string;
  isSystem: boolean;
};

type SelectedField = {
  fieldId: string;
  field: FieldDefinition;
  required: boolean;
  hidden: boolean;
  orderIndex: number;
};

export type FieldSchemeEditorFormProps = {
  mode: 'page' | 'modal';
  schemeId?: string;
  readOnly?: boolean;
  apiMode: 'admin' | 'workspace';
  workspaceId?: string;
  onCancel: () => void;
  onSaved?: () => void;
  hidePageChrome?: boolean;
  banner?: ReactNode;
};

export default function FieldSchemeEditorForm({
  mode,
  schemeId,
  readOnly = false,
  apiMode,
  workspaceId,
  onCancel,
  onSaved,
  hidePageChrome = false,
  banner,
}: FieldSchemeEditorFormProps) {
  const isEditMode = Boolean(schemeId);
  const showChrome = mode === 'page' && !hidePageChrome;
  const inputsDisabled = readOnly;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<SelectedField[]>([]);
  const [loading, setLoading] = useState(isEditMode);
  const [schemeReady, setSchemeReady] = useState(!isEditMode);
  const [saving, setSaving] = useState(false);
  const [resourceUpdatedAt, setResourceUpdatedAt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    variant: FeedbackModalVariant;
    title: string;
    message: string;
  } | null>(null);

  const closeFeedback = useCallback(() => setFeedback(null), []);
  useCancelOnEscape(feedback !== null, closeFeedback);

  const showFeedback = (variant: FeedbackModalVariant, title: string, message: string) => {
    setFeedback({ variant, title, message });
  };

  const authHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    fetchFields();
    if (isEditMode && schemeId) {
      fetchScheme();
    } else if (!isEditMode) {
      setLoading(false);
    }
  }, [schemeId, apiMode, workspaceId, isEditMode]);

  const fetchFields = async () => {
    try {
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error('Failed to fetch fields');
      const data = await response.json();

      const active = data.filter((f: any) => f.settings?.isActive !== false);
      setAvailableFields(active);

      if (!isEditMode && apiMode === 'admin') {
        const systemFields = active.filter((f: any) => f.isSystem);
        const selected = systemFields.map((f: any, index: number) => ({
          fieldId: f.id,
          field: f,
          required: f.key === 'SUMMARY',
          hidden: false,
          orderIndex: index,
        }));
        setSelectedFields(selected);
      }
    } catch (error) {
      console.error('Failed to fetch fields:', error);
    }
  };

  const fetchScheme = async () => {
    if (!schemeId) return;
    try {
      const url =
        apiMode === 'workspace' && workspaceId
          ? `${base}/api/workspaces/${workspaceId}/activity-field-schemes/${schemeId}`
          : `${base}/api/workspace-settings/field-schemes/${schemeId}`;

      const response = await fetch(url, { headers: authHeaders() });
      if (!response.ok) throw new Error('Failed to fetch scheme');
      const data = await response.json();

      setName(data.name);
      setDescription(data.description || '');
      setResourceUpdatedAt(data.updatedAt);

      const selected = (data.fields || []).map((f: any) => ({
        fieldId: f.field.id,
        field: f.field,
        required: f.required,
        hidden: f.hidden,
        orderIndex: f.orderIndex,
      }));
      setSelectedFields(selected);
      if (apiMode === 'workspace') {
        const fromScheme = selected.map((row: SelectedField) => row.field);
        setAvailableFields((prev) => {
          const byId = new Map<string, FieldDefinition>();
          for (const field of [...prev, ...fromScheme]) {
            byId.set(field.id, field);
          }
          return Array.from(byId.values());
        });
      }
      setSchemeReady(true);
    } catch (error) {
      console.error('Failed to fetch scheme:', error);
      showFeedback('error', 'Could not load scheme', 'The field scheme could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isEditMode || !schemeReady || availableFields.length === 0 || readOnly) return;
    setSelectedFields((current) => {
      const selectedIds = new Set(current.map((field) => field.fieldId));
      const missing = availableFields.filter((field) => field.isSystem && !selectedIds.has(field.id));
      if (missing.length === 0) return current;
      return [
        ...current,
        ...missing.map((field, index) => ({
          fieldId: field.id,
          field,
          required: field.key === 'SUMMARY',
          hidden: false,
          orderIndex: current.length + index,
        })),
      ];
    });
  }, [availableFields, isEditMode, schemeReady, readOnly]);

  const handleSave = async () => {
    if (readOnly) return;
    if (!name.trim()) {
      showFeedback('warning', 'Missing scheme name', 'Please enter a scheme name.');
      return;
    }
    if (isEditMode && !resourceUpdatedAt) {
      showFeedback('warning', 'Version missing', 'Reload the scheme and try again.');
      return;
    }

    setSaving(true);
    try {
      const fieldsPayload = selectedFields.map((f) => ({
        fieldId: f.fieldId,
        required: f.required,
        hidden: f.hidden,
        orderIndex: f.orderIndex,
      }));

      if (apiMode === 'workspace' && workspaceId && schemeId && resourceUpdatedAt) {
        const response = await fetch(
          `${base}/api/workspaces/${workspaceId}/activity-field-schemes/${schemeId}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders(),
            },
            body: JSON.stringify({
              name: name.trim(),
              description: description.trim() || null,
              fields: fieldsPayload,
              expectedUpdatedAt: resourceUpdatedAt,
            }),
          },
        );
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.message || error.error || 'Could not save scheme');
        }
        const updated = await response.json();
        setResourceUpdatedAt(updated.updatedAt);
        onSaved?.();
        return;
      }

      if (apiMode === 'admin') {
        if (isEditMode && schemeId) {
          const metaResponse = await fetch(`${base}/api/workspace-settings/field-schemes/${schemeId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders(),
            },
            body: JSON.stringify({
              name: name.trim(),
              description: description.trim() || null,
            }),
          });
          if (!metaResponse.ok) {
            const error = await metaResponse.json();
            throw new Error(error.error);
          }
          const meta = await metaResponse.json();

          const fieldsResponse = await fetch(
            `${base}/api/workspace-settings/field-schemes/${schemeId}/fields`,
            {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                ...authHeaders(),
              },
              body: JSON.stringify({
                fields: fieldsPayload,
                expectedUpdatedAt: meta.updatedAt,
              }),
            },
          );
          if (!fieldsResponse.ok) {
            const error = await fieldsResponse.json();
            throw new Error(error.error);
          }
          const updated = await fieldsResponse.json();
          setResourceUpdatedAt(updated.updatedAt);
          onSaved?.();
          return;
        }

        const metaResponse = await fetch(`${base}/api/workspace-settings/field-schemes`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
          },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
          }),
        });
        if (!metaResponse.ok) {
          const error = await metaResponse.json();
          throw new Error(error.error);
        }
        const schemeData = await metaResponse.json();

        const fieldsResponse = await fetch(
          `${base}/api/workspace-settings/field-schemes/${schemeData.id}/fields`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders(),
            },
            body: JSON.stringify({
              fields: fieldsPayload,
              expectedUpdatedAt: schemeData.updatedAt,
            }),
          },
        );
        if (!fieldsResponse.ok) {
          const error = await fieldsResponse.json();
          throw new Error(error.error);
        }
        onSaved?.();
      }
    } catch (error: any) {
      console.error('Failed to save scheme:', error);
      showFeedback('error', 'Could not save scheme', error?.message || 'The field scheme could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const addField = (field: FieldDefinition) => {
    if (inputsDisabled) return;
    if (selectedFields.find((f) => f.fieldId === field.id)) return;

    const newField: SelectedField = {
      fieldId: field.id,
      field,
      required: false,
      hidden: false,
      orderIndex: selectedFields.length,
    };

    setSelectedFields([...selectedFields, newField]);
  };

  const removeField = (fieldId: string) => {
    if (inputsDisabled) return;
    const field = selectedFields.find((f) => f.fieldId === fieldId);
    if (field?.field.isSystem) {
      showFeedback('warning', 'System field', 'System fields stay on the scheme.');
      return;
    }
    setSelectedFields(selectedFields.filter((f) => f.fieldId !== fieldId));
  };

  const toggleRequired = (fieldId: string) => {
    if (inputsDisabled) return;
    setSelectedFields(
      selectedFields.map((f) => {
        if (f.fieldId === fieldId) {
          if (f.field.key === 'SUMMARY') return f;
          return { ...f, required: !f.required };
        }
        return f;
      }),
    );
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (inputsDisabled) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = selectedFields.findIndex((f) => f.fieldId === active.id);
    const newIndex = selectedFields.findIndex((f) => f.fieldId === over.id);

    const reordered = [...selectedFields];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    const updated = reordered.map((f, i) => ({ ...f, orderIndex: i }));
    setSelectedFields(updated);
  };

  const getAvailableForSelection = () => {
    return availableFields.filter((f) => !selectedFields.find((sf) => sf.fieldId === f.id));
  };

  if (loading) {
    if (mode === 'modal') {
      return (
        <ConfigurationEditorModal
          isOpen
          onClose={onCancel}
          name={name || 'Loading…'}
          description={description}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          readOnly
          banner={banner}
          saveLabel="Save Scheme"
          onSave={() => undefined}
          saving
          saveEnabled={false}
        >
          <div style={{ fontSize: 14, color: '#667085' }}>Loading…</div>
        </ConfigurationEditorModal>
      );
    }
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: 14, color: '#667085' }}>Loading...</div>
      </div>
    );
  }

  const fieldPanels = (
    <div style={mode === 'modal' ? modalColumnsStyle : columnsContainerStyle}>
      {!readOnly && (
        <AvailableFieldsPanel
          fields={getAvailableForSelection()}
          onAddField={addField}
          fillHeight={mode === 'modal'}
        />
      )}
      <SelectedFieldsPanel
        selectedFields={selectedFields}
        onDragEnd={handleDragEnd}
        onRemove={removeField}
        onToggleRequired={toggleRequired}
        fillHeight={mode === 'modal'}
      />
    </div>
  );

  const feedbackModal = (
    <FeedbackModal
      open={feedback !== null}
      variant={feedback?.variant}
      title={feedback?.title || ''}
      message={feedback?.message || ''}
      onClose={closeFeedback}
    />
  );

  if (mode === 'modal') {
    return (
      <>
        <ConfigurationEditorModal
          isOpen
          onClose={onCancel}
          name={name}
          description={description}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          readOnly={readOnly}
          banner={banner}
          saveLabel="Save Scheme"
          onSave={handleSave}
          saving={saving}
          saveEnabled={!!name.trim()}
        >
          {fieldPanels}
        </ConfigurationEditorModal>
        {feedbackModal}
      </>
    );
  }

  return (
    <div style={containerStyle}>
      {showChrome && (
        <div style={headerStyle}>
          <button type="button" onClick={onCancel} style={backBtnStyle}>
            <ArrowLeft size={20} />
            Back to Field Schemes
          </button>
        </div>
      )}

      {showChrome && (
        <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 24 }}>
          {isEditMode ? 'Edit Field Scheme' : 'Create Field Scheme'}
        </h2>
      )}

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Scheme Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Software Development Fields"
            style={inputStyle}
            disabled={inputsDisabled}
            readOnly={inputsDisabled}
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this field scheme..."
            style={{ ...inputStyle, minHeight: 80, resize: 'vertical' }}
            disabled={inputsDisabled}
            readOnly={inputsDisabled}
          />
        </div>
      </div>

      {fieldPanels}

      {feedbackModal}

      {!readOnly && (
        <div style={actionsStyle}>
          <button type="button" onClick={onCancel} style={cancelBtnStyle}>
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !name.trim()}
            style={{
              ...saveBtnStyle,
              opacity: !name.trim() ? 0.5 : 1,
            }}
          >
            {saving ? 'Saving...' : 'Save Scheme'}
          </button>
        </div>
      )}
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  padding: '24px 32px',
  maxWidth: 1400,
};

const modalContainerStyle: React.CSSProperties = { padding: 0, maxWidth: '100%' };

const headerStyle: React.CSSProperties = {
  marginBottom: 24,
};

const backBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 12px',
  background: 'none',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  color: '#344054',
  cursor: 'pointer',
};

const sectionStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 2fr',
  gap: 16,
  marginBottom: 32,
};

const fieldStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};

const labelStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 500,
  color: '#344054',
};

const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};

const columnsContainerStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 24,
  marginBottom: 32,
};

const modalColumnsStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)',
  gridTemplateRows: 'minmax(0, 1fr)',
  gap: 24,
  alignItems: 'stretch',
  flex: 1,
  minHeight: 0,
  height: '100%',
  overflow: 'hidden',
};

const actionsStyle: React.CSSProperties = {
  display: 'flex',
  gap: 12,
  justifyContent: 'flex-end',
  paddingTop: 24,
  borderTop: '1px solid #EAECF0',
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
  background: '#111827',
  color: '#fff',
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
};