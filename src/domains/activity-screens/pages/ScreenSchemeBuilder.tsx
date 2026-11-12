import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import type { DragEndEvent } from '@dnd-kit/core';
import type { ScreenField, FieldConfiguration } from '../components/ScreenField/SortableScreenField';
import FieldConfigurationModal from '../components/ScreenField/FieldConfigurationModal';
import TypeSelectionPanel from '../components/TypeSelectionPanel';
import ScreenConfigPanel from '../components/ScreenConfigPanel';
import { showNotice } from '../../../shared/components/notice';

type ScreenAssignment = {
  activityTypeId: string;
  screenId: string;
  screenFields: Array<{
    fieldId: string;
    required: boolean;
    orderIndex: number;
    isLocked: boolean;
  }>;
};

export default function ScreenSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = id && id !== 'new';

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTypeSchemeId, setSelectedTypeSchemeId] = useState('');
  const [typeSchemes, setTypeSchemes] = useState<any[]>([]);
  const [activityTypes, setActivityTypes] = useState<any[]>([]);
  const [screens, setScreens] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<ScreenAssignment[]>([]);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [availableFields, setAvailableFields] = useState<any[]>([]);
  const [fieldSearchQuery, setFieldSearchQuery] = useState('');
  const [selectedScreenId, setSelectedScreenId] = useState<string | null>(null);
  const [screenSearchQuery, setScreenSearchQuery] = useState('');
  const [selectedScreen, setSelectedScreen] = useState<any>(null);
  const [showCreateScreen, setShowCreateScreen] = useState(false);
  const [selectedFieldSchemeId, setSelectedFieldSchemeId] = useState('');
  const [fieldSchemes, setFieldSchemes] = useState<any[]>([]);
  const [fieldSchemeFilter, setFieldSchemeFilter] = useState('');
  const [filteredSchemes, setFilteredSchemes] = useState<any[]>([]);
  const [showSchemeDropdown, setShowSchemeDropdown] = useState(false);
  const [allFields, setAllFields] = useState<any[]>([]);
  const [fieldConfigurations, setFieldConfigurations] = useState<Record<string, FieldConfiguration>>({});
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedFieldForConfig, setSelectedFieldForConfig] = useState<ScreenField | null>(null);

  useEffect(() => {
    fetchTypeSchemes();
    fetchFieldSchemes();
    fetchAllScreens();
    fetchAllFields();
    if (isEditMode) fetchScheme();
  }, [id]);

  useEffect(() => {
    if (selectedTypeSchemeId) fetchTypesForScheme(selectedTypeSchemeId);
  }, [selectedTypeSchemeId]);

  useEffect(() => {
    if (selectedFieldSchemeId) {
      fetchAvailableFields();
    }
  }, [selectedFieldSchemeId]);

  useEffect(() => {
    if (!selectedTypeId || screens.length === 0) return;
    const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
    if (assignment) {
      const screen = screens.find(s => s.id === assignment.screenId);
      setSelectedScreenId(assignment.screenId);
      setSelectedScreen(screen || null);
    } else {
      setSelectedScreenId(null);
      setSelectedScreen(null);
    }
  }, [selectedTypeId, assignments, screens]);

  useEffect(() => {
    handleSchemeFilter(fieldSchemeFilter);
  }, [fieldSchemeFilter, fieldSchemes]);

  const fetchTypeSchemes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      setTypeSchemes(await response.json());
    } catch (error) {
      console.error('Failed to fetch type schemes');
    }
  };

  const fetchFieldSchemes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      setFieldSchemes(await response.json());
    } catch (error) {
      console.error('Failed to fetch field schemes');
    }
  };

  const fetchAllScreens = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screens?screenType=STANDARD`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      setScreens(await response.json());
    } catch (error) {
      console.error('Failed to fetch screens');
    }
  };

  const fetchAllFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      setAllFields(await response.json());
    } catch (error) {
      console.error('Failed to fetch all fields');
    }
  };

  const handleSchemeFilter = (value: string) => {
    setFieldSchemeFilter(value);
    setShowSchemeDropdown(value.length > 0);
    const filtered = fieldSchemes.filter(scheme =>
      scheme.name.toLowerCase().includes(value.toLowerCase())
    );
    setFilteredSchemes(filtered);
  };

  const fetchTypesForScheme = async (schemeId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const scheme = await response.json();

      const types: any[] = [];
      if (scheme.levels) {
        for (const level of scheme.levels) {
          if (level.assignments) {
            for (const assignment of level.assignments) {
              const activityType = assignment.type || assignment.activityType;
              if (activityType && !types.find(t => t.id === activityType.id)) {
                types.push(activityType);
              }
            }
          }
        }
      }

      setActivityTypes(types);
      if (types.length > 0 && !selectedTypeId) {
        setSelectedTypeId(types[0].id);
      }
    } catch (error) {
      console.error('Failed to fetch types');
    }
  };

  const fetchAvailableFields = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/field-schemes/${selectedFieldSchemeId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const scheme = await response.json();
      setAvailableFields(scheme.fields.map((f: any) => f.field));
    } catch (error) {
      console.error('Failed to fetch available fields');
    }
  };

  const fetchScheme = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screen-schemes/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();

      setName(data.name);
      setDescription(data.description || '');
      setSelectedTypeSchemeId(data.activityTypeSchemeId);
      if (data.fieldSchemeId) {
        setSelectedFieldSchemeId(data.fieldSchemeId);
      }

      const existingAssignments = data.assignments.map((a: any) => ({
        activityTypeId: a.activityTypeId,
        screenId: a.screenId,
        screenFields: a.screen.fields.map((f: any) => ({
          fieldId: f.field.id,
          required: f.required,
          orderIndex: f.orderIndex,
          isLocked: f.isLocked ?? f.field.isSystem ?? false,
        })),
      }));
      setAssignments(existingAssignments);
    } catch (error) {
      console.error('Failed to fetch scheme');
    } finally {
      setLoading(false);
    }
  };

  const buildScreenFieldsFromScreen = (screen: any) => {
    return (screen.fields || []).map((f: any) => ({
      fieldId: f.field.id,
      required: f.required,
      orderIndex: f.orderIndex,
      isLocked: f.isLocked ?? f.field.isSystem ?? false,
    }));
  };

  const commitAssignment = (typeId: string, screen: any) => {
    const screenFields = buildScreenFieldsFromScreen(screen);
    setAssignments(prev => {
      const existing = prev.find(a => a.activityTypeId === typeId);
      if (existing) {
        return prev.map(a =>
          a.activityTypeId === typeId
            ? { ...a, screenId: screen.id, screenFields }
            : a
        );
      }
      return [...prev, { activityTypeId: typeId, screenId: screen.id, screenFields }];
    });
  };

  const handleSave = async () => {
    if (!name.trim() || !selectedTypeSchemeId || !selectedFieldSchemeId) {
      showNotice({ variant: 'warning', message: 'Please fill all required fields' });
      return;
    }
    if (assignments.length !== activityTypes.length) {
      showNotice({ variant: 'warning', message: 'All types must be mapped to a screen' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const metaUrl = isEditMode
        ? `${base}/api/workspace-settings/screen-schemes/${id}`
        : `${base}/api/workspace-settings/screen-schemes`;

      const metaResponse = await fetch(metaUrl, {
        method: isEditMode ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          activityTypeSchemeId: selectedTypeSchemeId,
          fieldSchemeId: selectedFieldSchemeId,
        }),
      });

      if (!metaResponse.ok) {
        const err = await metaResponse.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save scheme metadata');
      }
      const schemeData = await metaResponse.json();
      const schemeId = schemeData.id;

      for (const assignment of assignments) {
        const fieldsPayload = assignment.screenFields.map(f => ({
          fieldId: f.fieldId,
          orderIndex: f.orderIndex,
          required: f.required,
          isLocked: f.isLocked,
        }));

        const fieldsResp = await fetch(`${base}/api/workspace-settings/screens/${assignment.screenId}/fields`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ fields: fieldsPayload }),
        });
        if (!fieldsResp.ok) {
          const err = await fieldsResp.json().catch(() => ({}));
          throw new Error(err.error || `Failed to save fields for screen ${assignment.screenId}`);
        }
      }

      const assignmentsPayload = assignments.map(a => ({
        activityTypeId: a.activityTypeId,
        screenId: a.screenId,
      }));

      const assignmentsResp = await fetch(`${base}/api/workspace-settings/screen-schemes/${schemeId}/assignments`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ assignments: assignmentsPayload }),
      });
      if (!assignmentsResp.ok) {
        const err = await assignmentsResp.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save assignments');
      }

      navigate('/settings/activity-screen-schemes');
    } catch (error: any) {
      console.error('Save error:', error);
      showNotice({ variant: 'warning', message: error.message || 'Failed to save scheme' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddField = (fieldId: string) => {
    if (!selectedTypeId) return;
    const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
    if (!assignment) return;
    if (assignment.screenFields.find(f => f.fieldId === fieldId)) return;

    const updatedFields = [
      ...assignment.screenFields,
      { fieldId, required: false, orderIndex: assignment.screenFields.length, isLocked: false },
    ];

    setAssignments(prev => prev.map(a =>
      a.activityTypeId === selectedTypeId ? { ...a, screenFields: updatedFields } : a
    ));
  };

  const handleRemoveField = (fieldId: string) => {
    if (!selectedTypeId) return;
    const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
    if (!assignment) return;
    const sf = assignment.screenFields.find(f => f.fieldId === fieldId);
    if (sf?.isLocked) return;

    const updatedFields = assignment.screenFields
      .filter(f => f.fieldId !== fieldId)
      .map((f, i) => ({ ...f, orderIndex: i }));

    setAssignments(prev => prev.map(a =>
      a.activityTypeId === selectedTypeId ? { ...a, screenFields: updatedFields } : a
    ));
  };

  const handleToggleRequired = (fieldId: string) => {
    if (!selectedTypeId) return;
    const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
    if (!assignment) return;

    setAssignments(prev => prev.map(a =>
      a.activityTypeId === selectedTypeId
        ? {
            ...a,
            screenFields: a.screenFields.map(f =>
              f.fieldId === fieldId ? { ...f, required: !f.required } : f
            ),
          }
        : a
    ));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !selectedTypeId) return;
    const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
    if (!assignment) return;

    const oldIndex = assignment.screenFields.findIndex(f => f.fieldId === active.id);
    const newIndex = assignment.screenFields.findIndex(f => f.fieldId === over.id);
    const reordered = [...assignment.screenFields];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);
    const updated = reordered.map((f, i) => ({ ...f, orderIndex: i }));

    setAssignments(prev => prev.map(a =>
      a.activityTypeId === selectedTypeId ? { ...a, screenFields: updated } : a
    ));
  };

  const handleConfigureField = (screenField: ScreenField) => {
    setSelectedFieldForConfig(screenField);
    setShowConfigModal(true);
  };

  const updateFieldConfiguration = (fieldId: string, config: FieldConfiguration) => {
    setFieldConfigurations(prev => ({ ...prev, [fieldId]: config }));
  };

  const handleCreateScreen = async () => {
    if (!screenSearchQuery.trim()) return;
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/screens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: screenSearchQuery.trim(), screenType: 'STANDARD' }),
      });
      if (!response.ok) throw new Error();
      const newScreen = await response.json();

      const defaultFieldsPayload = availableFields.map((field: any, index: number) => ({
        fieldId: field.id,
        orderIndex: index,
        required: field.key === 'SUMMARY',
        isLocked: field.isSystem,
      }));

      await fetch(`${base}/api/workspace-settings/screens/${newScreen.id}/fields`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fields: defaultFieldsPayload }),
      });

      await fetchAllScreens();

      const refreshedScreens = await fetch(`${base}/api/workspace-settings/screens?screenType=STANDARD`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then(r => r.json());
      const fullScreen = refreshedScreens.find((s: any) => s.id === newScreen.id);

      setSelectedScreen(fullScreen || newScreen);
      setSelectedScreenId(newScreen.id);
      setScreenSearchQuery('');
      setShowCreateScreen(false);
      if (selectedTypeId && fullScreen) {
        commitAssignment(selectedTypeId, fullScreen);
      }
    } catch (error) {
      console.error('Failed to create screen');
      showNotice({ variant: 'warning', message: 'Failed to create screen' });
    }
  };

  const currentAssignment = assignments.find(a => a.activityTypeId === selectedTypeId);
  const enrichedScreenFields: ScreenField[] = (currentAssignment?.screenFields || [])
    .map(sf => {
      const fieldMeta = allFields.find((f: any) => f.id === sf.fieldId)
        || screens.flatMap((s: any) => (s.fields || []).map((f: any) => f.field)).find((f: any) => f?.id === sf.fieldId);
      return {
        fieldId: sf.fieldId,
        field: fieldMeta || { id: sf.fieldId, key: '', name: 'Unknown', type: '', isSystem: false },
        orderIndex: sf.orderIndex,
        required: sf.required,
        isLocked: sf.isLocked,
      };
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const currentFieldIds = new Set((currentAssignment?.screenFields || []).map(sf => sf.fieldId));
  const getAvailableForSelection = () => {
    if (!selectedFieldSchemeId) {
      return allFields.filter((field: any) => !currentFieldIds.has(field.id));
    }
    return availableFields.filter((field: any) => !currentFieldIds.has(field.id));
  };

  if (loading) {
    return <div style={containerStyle}><div style={{ color: '#667085' }}>Loading...</div></div>;
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <button onClick={() => navigate('/settings/activity-screen-schemes')} style={backBtnStyle}>
          <ArrowLeft size={20} />
          Back
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ fontSize: 24, fontWeight: 600 }}>
          {isEditMode ? 'Edit Screen Scheme' : 'Create Screen Scheme'}
        </h2>
        <button
          onClick={handleSave}
          disabled={saving || !name.trim() || !selectedTypeSchemeId || !selectedFieldSchemeId || assignments.length !== activityTypes.length}
          style={{
            ...saveBtnStyle,
            opacity: (!name.trim() || !selectedTypeSchemeId || !selectedFieldSchemeId || assignments.length !== activityTypes.length) ? 0.5 : 1,
          }}
        >
          <Save size={16} />
          {saving ? 'Saving...' : 'Save Scheme'}
        </button>
      </div>

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Scheme Name *</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Software Development Screens" style={inputStyle} />
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Activity Type Scheme *</label>
          <select value={selectedTypeSchemeId} onChange={(e) => setSelectedTypeSchemeId(e.target.value)} style={selectStyle}>
            <option value="">Select scheme...</option>
            {typeSchemes.map(scheme => (
              <option key={scheme.id} value={scheme.id}>{scheme.name}</option>
            ))}
          </select>
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Field Scheme *</label>
          <select value={selectedFieldSchemeId} onChange={(e) => setSelectedFieldSchemeId(e.target.value)} style={selectStyle}>
            <option value="">Select field scheme...</option>
            {fieldSchemes.map(scheme => (
              <option key={scheme.id} value={scheme.id}>{scheme.name}</option>
            ))}
          </select>
        </div>
        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description..." style={textareaStyle} rows={3} />
        </div>
      </div>

      {activityTypes.length > 0 && (
        <div style={workspaceStyle}>
          <TypeSelectionPanel
            activityTypes={activityTypes}
            selectedTypeId={selectedTypeId}
            assignments={assignments}
            onSelectType={setSelectedTypeId}
          />

          {selectedTypeId && (
            <ScreenConfigPanel
              selectedTypeId={selectedTypeId}
              activityTypes={activityTypes}
              selectedScreen={selectedScreen}
              selectedScreenId={selectedScreenId}
              screenSearchQuery={screenSearchQuery}
              screens={screens}
              screenFields={enrichedScreenFields}
              fieldConfigurations={fieldConfigurations}
              fieldSchemes={fieldSchemes}
              fieldSchemeFilter={fieldSchemeFilter}
              selectedFieldSchemeId={selectedFieldSchemeId}
              showSchemeDropdown={showSchemeDropdown}
              filteredSchemes={filteredSchemes}
              fieldSearchQuery={fieldSearchQuery}
              showCreateScreen={showCreateScreen}
              availableFieldsForSelection={getAvailableForSelection()}
              onScreenSelect={(screen) => {
                setSelectedScreen(screen);
                setSelectedScreenId(screen.id);
                setScreenSearchQuery('');
                setShowCreateScreen(false);
                if (selectedTypeId) {
                  commitAssignment(selectedTypeId, screen);
                }
              }}
              onScreenClear={() => {
                setSelectedScreen(null);
                setSelectedScreenId(null);
                setShowCreateScreen(false);
                if (selectedTypeId) {
                  setAssignments(prev => prev.filter(a => a.activityTypeId !== selectedTypeId));
                }
              }}
              onScreenSearchChange={(query) => {
                setScreenSearchQuery(query);
                setShowCreateScreen(false);
              }}
              onCreateScreenClick={() => setShowCreateScreen(true)}
              onDragEnd={handleDragEnd}
              onToggleRequired={handleToggleRequired}
              onConfigure={handleConfigureField}
              onRemoveField={handleRemoveField}
              onFieldSchemeFilterChange={handleSchemeFilter}
              onFieldSchemeSelect={(schemeId) => {
                setSelectedFieldSchemeId(schemeId);
                setFieldSchemeFilter('');
                setShowSchemeDropdown(false);
              }}
              onClearFieldSchemeFilter={() => {
                setSelectedFieldSchemeId('');
                setFieldSchemeFilter('');
                setShowSchemeDropdown(false);
              }}
              onFieldSearchChange={setFieldSearchQuery}
              onAddField={handleAddField}
            />
          )}
        </div>
      )}

      {showConfigModal && selectedFieldForConfig && (
        <FieldConfigurationModal
          field={selectedFieldForConfig.field}
          configuration={fieldConfigurations[selectedFieldForConfig.fieldId] || {
            defaultValue: '',
            requiredTo: 'none',
            hideToCreation: 'none',
            hideToView: 'none',
            editableBy: 'all',
          }}
          onSave={(config) => updateFieldConfiguration(selectedFieldForConfig.fieldId, config)}
          onClose={() => { setShowConfigModal(false); setSelectedFieldForConfig(null); }}
        />
      )}

      {showCreateScreen && (
        <div style={modalOverlayStyle} onClick={() => setShowCreateScreen(false)}>
          <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h3 style={modalTitleStyle}>Create New Screen</h3>
              <button onClick={() => setShowCreateScreen(false)} style={modalCloseButtonStyle}>×</button>
            </div>
            <div style={modalBodyStyle}>
              <p>Create a new Standard Screen named "{screenSearchQuery}"?</p>
              <p style={{ fontSize: 12, color: '#667085', marginTop: 8 }}>
                This will create a screen with default fields from the selected field scheme.
              </p>
            </div>
            <div style={modalFooterStyle}>
              <button onClick={() => setShowCreateScreen(false)} style={modalCancelButtonStyle}>Cancel</button>
              <button onClick={handleCreateScreen} style={modalConfirmButtonStyle}>Create Screen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: '24px 32px', maxWidth: 1600 };
const headerStyle: React.CSSProperties = { marginBottom: 24 };
const backBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'none', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, color: '#344054', cursor: 'pointer' };
const sectionStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 };
const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' };
const workspaceStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '250px 1fr', gap: 24, marginBottom: 32 };
const saveBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const textareaStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', resize: 'vertical', fontFamily: 'inherit' };
const modalOverlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalContentStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, width: '90%', maxWidth: 400, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #EAECF0' };
const modalTitleStyle: React.CSSProperties = { fontSize: 18, fontWeight: 600, color: '#111827', margin: 0 };
const modalCloseButtonStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', fontSize: 20 };
const modalBodyStyle: React.CSSProperties = { padding: '20px 24px' };
const modalFooterStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 12, padding: '16px 24px', borderTop: '1px solid #EAECF0' };
const modalCancelButtonStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const modalConfirmButtonStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#10B981', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
