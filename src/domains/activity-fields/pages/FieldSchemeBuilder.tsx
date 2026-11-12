import { useCallback, useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { DragEndEvent } from '@dnd-kit/core';
import AvailableFieldsPanel from '../components/AvailableFieldsPanel';
import SelectedFieldsPanel from '../components/SelectedFieldsPanel';
import FeedbackModal, { type FeedbackModalVariant } from '../../../shared/components/FeedbackModal';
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

export default function FieldSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = id && id !== 'new';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<SelectedField[]>([]);
  const [loading, setLoading] = useState(isEditMode);
  const [schemeReady, setSchemeReady] = useState(!isEditMode);
  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    fetchFields();
    if (isEditMode) {
      fetchScheme();
    }
  }, [id]);

  const fetchFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch fields');
      const data = await response.json();
      
      const active = data.filter((f: any) => f.settings?.isActive !== false);
      setAvailableFields(active);

      if (!isEditMode) {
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
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch scheme');
      const data = await response.json();

      setName(data.name);
      setDescription(data.description || '');

      const selected = data.fields.map((f: any) => ({
        fieldId: f.field.id,
        field: f.field,
        required: f.required,
        hidden: f.hidden,
        orderIndex: f.orderIndex,
      }));
      setSelectedFields(selected);
      setSchemeReady(true);
    } catch (error) {
      console.error('Failed to fetch scheme:', error);
      showFeedback('error', 'Could not load scheme', 'The field scheme could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isEditMode || !schemeReady || availableFields.length === 0) return;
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
  }, [availableFields, isEditMode, schemeReady]);

  const handleSave = async () => {
    if (!name.trim()) {
      showFeedback('warning', 'Missing scheme name', 'Please enter a scheme name.');
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      
      const metaUrl = isEditMode
        ? `${base}/api/workspace-settings/field-schemes/${id}`
        : `${base}/api/workspace-settings/field-schemes`;
      
      const metaResponse = await fetch(metaUrl, {
        method: isEditMode ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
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
      const schemeId = schemeData.id;

      const fieldsPayload = selectedFields.map(f => ({
        fieldId: f.fieldId,
        required: f.required,
        hidden: f.hidden,
        orderIndex: f.orderIndex,
      }));

      const fieldsResponse = await fetch(`${base}/api/workspace-settings/field-schemes/${schemeId}/fields`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fields: fieldsPayload }),
      });

      if (!fieldsResponse.ok) {
        const error = await fieldsResponse.json();
        throw new Error(error.error);
      }

      navigate('/settings/activity-field-schemes');
    } catch (error: any) {
      console.error('Failed to save scheme:', error);
      showFeedback('error', 'Could not save scheme', error?.message || 'The field scheme could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const addField = (field: FieldDefinition) => {
    if (selectedFields.find(f => f.fieldId === field.id)) return;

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
    const field = selectedFields.find(f => f.fieldId === fieldId);
    if (field?.field.isSystem) {
      showFeedback('warning', 'System field', 'System fields stay on the scheme.');
      return;
    }

    setSelectedFields(selectedFields.filter(f => f.fieldId !== fieldId));
  };

  const toggleRequired = (fieldId: string) => {
    setSelectedFields(selectedFields.map(f => {
      if (f.fieldId === fieldId) {
        if (f.field.key === 'SUMMARY') return f;
        return { ...f, required: !f.required };
      }
      return f;
    }));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = selectedFields.findIndex(f => f.fieldId === active.id);
    const newIndex = selectedFields.findIndex(f => f.fieldId === over.id);

    const reordered = [...selectedFields];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    const updated = reordered.map((f, i) => ({ ...f, orderIndex: i }));
    setSelectedFields(updated);
  };

  const getAvailableForSelection = () => {
    return availableFields.filter(f => !selectedFields.find(sf => sf.fieldId === f.id));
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
        <button onClick={() => navigate('/settings/activity-field-schemes')} style={backBtnStyle}>
          <ArrowLeft size={20} />
          Back to Field Schemes
        </button>
      </div>

      <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 24 }}>
        {isEditMode ? 'Edit Field Scheme' : 'Create Field Scheme'}
      </h2>

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Scheme Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Software Development Fields"
            style={inputStyle}
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this field scheme..."
            style={{ ...inputStyle, minHeight: 80, resize: 'vertical' }}
          />
        </div>
      </div>

      <div style={columnsContainerStyle}>
        <AvailableFieldsPanel
          fields={getAvailableForSelection()}
          onAddField={addField}
        />

        <SelectedFieldsPanel
          selectedFields={selectedFields}
          onDragEnd={handleDragEnd}
          onRemove={removeField}
          onToggleRequired={toggleRequired}
        />
      </div>

      <FeedbackModal
        open={feedback !== null}
        variant={feedback?.variant}
        title={feedback?.title || ''}
        message={feedback?.message || ''}
        onClose={closeFeedback}
      />

      <div style={actionsStyle}>
        <button onClick={() => navigate('/settings/activity-field-schemes')} style={cancelBtnStyle}>
          Cancel
        </button>
        <button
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
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  padding: '24px 32px',
  maxWidth: 1400,
};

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
