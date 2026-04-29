import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import LayoutSettingsModal from '../components/ScreenField/LayoutSettingsModal';
import TypeSelectionPanel from '../components/TypeSelectionPanel';
import ScreenConfigPanel from '../components/ScreenConfigPanel';

type ScreenAssignment = {
  activityTypeId: string;
  screenId: string;
  screenFields: Array<{
    fieldId: string;
    required: boolean;
    orderIndex: number;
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
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [fieldSchemeFilter, setFieldSchemeFilter] = useState('');
  const [filteredSchemes, setFilteredSchemes] = useState<any[]>([]);
  const [showSchemeDropdown, setShowSchemeDropdown] = useState(false);
  const [allFields, setAllFields] = useState<any[]>([]);
  const [layoutSettingsModal, setLayoutSettingsModal] = useState<{
    isOpen: boolean;
    fieldId: string;
    fieldName: string;
    settings: any;
  }>({
    isOpen: false,
    fieldId: '',
    fieldName: '',
    settings: {},
  });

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

      const existingAssignments = data.assignments.map((a: any) => ({
        activityTypeId: a.activityTypeId,
        screenId: a.screenId,
        screenFields: a.screen.fields.map((f: any) => ({
          fieldId: f.field.id,
          required: f.required,
          orderIndex: f.orderIndex,
        })),
      }));
      setAssignments(existingAssignments);
    } catch (error) {
      console.error('Failed to fetch scheme');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !selectedTypeSchemeId) {
      alert('Please fill all required fields');
      return;
    }

    if (assignments.length !== activityTypes.length) {
      alert('All types must be mapped to a screen');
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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          activityTypeSchemeId: selectedTypeSchemeId,
        }),
      });

      if (!metaResponse.ok) throw new Error();
      const schemeData = await metaResponse.json();
      const schemeId = schemeData.id;

      for (const assignment of assignments) {
        const screenFieldsResponse = await fetch(`${base}/api/workspace-settings/screens/${assignment.screenId}/fields`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ fields: assignment.screenFields }),
        });

        if (!screenFieldsResponse.ok) throw new Error();
      }

      const assignmentsPayload = assignments.map(a => ({
        activityTypeId: a.activityTypeId,
        screenId: a.screenId,
      }));

      const assignmentsResponse = await fetch(`${base}/api/workspace-settings/screen-schemes/${schemeId}/assignments`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ assignments: assignmentsPayload }),
      });

      if (!assignmentsResponse.ok) throw new Error();

      navigate('/settings/activity-screen-schemes');
    } catch (error: any) {
      alert(error.message || 'Failed to save scheme');
    } finally {
      setSaving(false);
    }
  };

  const saveScreenFields = async (screenId: string, fields: any[]) => {
    try {
      const token = localStorage.getItem('token');
      const fieldsPayload = fields.map(f => ({
        fieldId: f.fieldId,
        orderIndex: f.orderIndex,
        required: f.required,
        isLocked: availableFields.find((fld: any) => fld.id === f.fieldId)?.isSystem || false,
      }));

      const response = await fetch(`${base}/api/workspace-settings/screens/${screenId}/fields`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fields: fieldsPayload }),
      });

      if (response.ok) {
        console.log('✅ Auto-saved screen fields');
      }
    } catch (error) {
      console.error('Failed to auto-save screen fields:', error);
    }
  };

  const addFieldToType = async (typeId: string, fieldId: string) => {
    const assignment = assignments.find(a => a.activityTypeId === typeId);
    if (!assignment) return;
    if (assignment.screenFields.find(f => f.fieldId === fieldId)) return;

    const updatedFields = [
      ...assignment.screenFields,
      { fieldId, required: false, orderIndex: assignment.screenFields.length },
    ];

    setAssignments(assignments.map(a => 
      a.activityTypeId === typeId ? { ...a, screenFields: updatedFields } : a
    ));

    await saveScreenFields(assignment.screenId, updatedFields);
  };

  const removeFieldFromType = async (typeId: string, fieldId: string) => {
    const assignment = assignments.find(a => a.activityTypeId === typeId);
    if (!assignment) return;

    const field = availableFields.find((f: any) => f.id === fieldId);
    if (field?.isSystem) {
      alert('System fields cannot be removed');
      return;
    }

    const updatedFields = assignment.screenFields.filter(f => f.fieldId !== fieldId);

    setAssignments(assignments.map(a =>
      a.activityTypeId === typeId ? { ...a, screenFields: updatedFields } : a
    ));

    await saveScreenFields(assignment.screenId, updatedFields);
  };

  const toggleRequiredForType = async (typeId: string, fieldId: string) => {
    const assignment = assignments.find(a => a.activityTypeId === typeId);
    if (!assignment) return;

    const field = availableFields.find((f: any) => f.id === fieldId);
    if (field?.key === 'SUMMARY') return;

    const updatedFields = assignment.screenFields.map(f =>
      f.fieldId === fieldId ? { ...f, required: !f.required } : f
    );

    setAssignments(assignments.map(a =>
      a.activityTypeId === typeId ? { ...a, screenFields: updatedFields } : a
    ));

    await saveScreenFields(assignment.screenId, updatedFields);
  };

  const handleAddField = (fieldId: string) => {
    if (!selectedTypeId) return;
    addFieldToType(selectedTypeId, fieldId);
  };

  const handleToggleRequired = (fieldId: string) => {
    if (!selectedTypeId) return;
    toggleRequiredForType(selectedTypeId, fieldId);
  };

  const handleRemoveField = (fieldId: string) => {
    if (!selectedTypeId) return;
    removeFieldFromType(selectedTypeId, fieldId);
  };

  const handleOpenLayoutSettings = (fieldId: string, fieldName: string) => {
    setLayoutSettingsModal({ isOpen: true, fieldId, fieldName, settings: {} });
  };

  const handleSaveLayoutSettings = async (fieldId: string, settings: Record<string, any>) => {
    try {
      const token = localStorage.getItem('token');
      const currentAssignment = assignments.find(a => a.activityTypeId === selectedTypeId);
      
      if (!currentAssignment) {
        console.error('No current assignment found');
        return;
      }

      const response = await fetch(`${base}/api/workspace-settings/screens/${currentAssignment.screenId}/fields/${fieldId}/layout-settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          creationDefaultValue: settings.creationDefaultValue,
          creationRequiredTo: settings.creationRequiredTo,
          creationHideTo: settings.creationHideTo,
          viewHideTo: settings.viewHideTo,
          viewEditableBy: settings.viewEditableBy,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save layout settings');
      }

      console.log('Layout settings saved successfully');
    } catch (error) {
      console.error('Failed to save layout settings:', error);
      alert('Failed to save layout settings');
    }
  };

  const handleSaveScreen = async () => {
    if (!selectedScreenId || !selectedTypeId) return;
    
    try {
      const assignment = assignments.find(a => a.activityTypeId === selectedTypeId);
      if (assignment) {
        assignment.screenId = selectedScreenId;
        setAssignments([...assignments]);
      } else {
        setAssignments([...assignments, {
          activityTypeId: selectedTypeId,
          screenId: selectedScreenId,
          screenFields: currentScreenFields,
        }]);
      }
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Failed to save screen assignment');
    }
  };

  const handleCreateScreen = async () => {
    if (!screenSearchQuery.trim()) return;
    
    try {
      const token = localStorage.getItem('token');
      
      const response = await fetch(`${base}/api/workspace-settings/screens`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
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
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fields: defaultFieldsPayload }),
      });

      await fetchAllScreens();

      setSelectedScreen(newScreen);
      setSelectedScreenId(newScreen.id);
      setScreenSearchQuery('');
      setShowCreateScreen(false);
    } catch (error) {
      console.error('Failed to create screen');
      alert('Failed to create screen');
    }
  };

  const currentScreen = selectedScreenId ? screens.find(s => s.id === selectedScreenId) : null;
  const currentScreenFields = currentScreen?.fields?.map((f: any) => ({
    id: f.field.id,
    name: f.field.name,
    type: f.field.type,
    key: f.field.key,
    isSystem: f.field.isSystem,
    required: f.required,
    orderIndex: f.orderIndex,
  })).sort((a: any, b: any) => a.orderIndex - b.orderIndex) || [];

  const getAvailableForSelection = () => {
    if (!selectedFieldSchemeId) {
      return allFields.filter(field => 
        !currentScreenFields.find((sf: any) => sf.id === field.id)
      );
    }
    return availableFields.filter(field => 
      !currentScreenFields.find((sf: any) => sf.id === field.id)
    );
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
          disabled={saving || !name.trim() || assignments.length !== activityTypes.length}
          style={{
            ...saveBtnStyle,
            opacity: (!name.trim() || assignments.length !== activityTypes.length) ? 0.5 : 1,
          }}
        >
          <Save size={16} />
          {saving ? 'Saving...' : 'Save Scheme'}
        </button>
      </div>

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Scheme Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Software Development Screens"
            style={inputStyle}
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Activity Type Scheme *</label>
          <select
            value={selectedTypeSchemeId}
            onChange={(e) => setSelectedTypeSchemeId(e.target.value)}
            style={selectStyle}
          >
            <option value="">Select scheme...</option>
            {typeSchemes.map(scheme => (
              <option key={scheme.id} value={scheme.id}>{scheme.name}</option>
            ))}
          </select>
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description..."
            style={textareaStyle}
            rows={3}
          />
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
              hasUnsavedChanges={hasUnsavedChanges}
              currentScreenFields={currentScreenFields}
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
              }}
              onScreenClear={() => {
                setSelectedScreen(null);
                setSelectedScreenId(null);
                setShowCreateScreen(false);
              }}
              onScreenSearchChange={(query) => {
                setScreenSearchQuery(query);
                setShowCreateScreen(false);
              }}
              onCreateScreenClick={() => setShowCreateScreen(true)}
              onSaveScreen={handleSaveScreen}
              onToggleRequired={handleToggleRequired}
              onOpenLayoutSettings={handleOpenLayoutSettings}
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

      <LayoutSettingsModal
        isOpen={layoutSettingsModal.isOpen}
        onClose={() => setLayoutSettingsModal({ ...layoutSettingsModal, isOpen: false })}
        fieldName={layoutSettingsModal.fieldName}
        currentSettings={layoutSettingsModal.settings}
        onSave={(settings) => handleSaveLayoutSettings(layoutSettingsModal.fieldId, settings)}
      />

      {showCreateScreen && (
        <div style={modalOverlayStyle} onClick={() => setShowCreateScreen(false)}>
          <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h3 style={modalTitleStyle}>Create New Screen</h3>
              <button onClick={() => setShowCreateScreen(false)} style={modalCloseButtonStyle}>
                ×
              </button>
            </div>
            <div style={modalBodyStyle}>
              <p>Create a new Standard Screen named "{screenSearchQuery}"?</p>
              <p style={{ fontSize: 12, color: '#667085', marginTop: 8 }}>
                This will create a screen with default fields from the selected field scheme.
              </p>
            </div>
            <div style={modalFooterStyle}>
              <button onClick={() => setShowCreateScreen(false)} style={modalCancelButtonStyle}>
                Cancel
              </button>
              <button onClick={handleCreateScreen} style={modalConfirmButtonStyle}>
                Create Screen
              </button>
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
const sectionStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 24 };
const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: '#fff' };
const workspaceStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '250px 1fr', gap: 24, marginBottom: 32 };
const saveBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const textareaStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', resize: 'vertical', fontFamily: 'inherit' };

const modalOverlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalContentStyle: React.CSSProperties = { background: '#fff', borderRadius: 12, width: '90%', maxWidth: 400, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #EAECF0' };
const modalTitleStyle: React.CSSProperties = { fontSize: 18, fontWeight: 600, color: '#111827', margin: 0 };
const modalCloseButtonStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', fontSize: 20 };
const modalBodyStyle: React.CSSProperties = { padding: '20px 24px' };
const modalFooterStyle: React.CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: 12, padding: '16px 24px', borderTop: '1px solid #EAECF0' };
const modalCancelButtonStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: '#fff', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const modalConfirmButtonStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#10B981', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
