import { useEffect, useMemo, useState, type ReactNode } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { ArrowLeft } from 'lucide-react';
import type { DragEndEvent } from '@dnd-kit/core';
import type { FieldDefinition, ScreenField, FieldConfiguration } from './ScreenField/SortableScreenField';
import AvailableFieldsPanel from './AvailableFieldsPanel';
import ScreenFieldsPanel from './ScreenFieldsPanel';
import FieldConfigurationModal from './ScreenField/FieldConfigurationModal';
import { showNotice } from '../../../shared/components/notice';
import ConfigurationEditorModal from '../../../shared/components/settings/ConfigurationEditorModal';
import {
  buildFieldConfigurationsFromScreenFields,
  fieldConfigurationToLayout,
} from '../lib/screen-field-layout-map';

export type ScreenEditorFormProps = {
  mode: 'page' | 'modal';
  screenId?: string;
  readOnly?: boolean;
  apiMode: 'admin' | 'workspace';
  workspaceId?: string;
  fieldSchemeId?: string;
  onCancel: () => void;
  onSaved?: () => void;
  hidePageChrome?: boolean;
  banner?: ReactNode;
};

export default function ScreenEditorForm({
  mode,
  screenId,
  readOnly = false,
  apiMode,
  workspaceId,
  fieldSchemeId: fieldSchemeIdProp,
  onCancel,
  onSaved,
  hidePageChrome = false,
  banner,
}: ScreenEditorFormProps) {
  const isEditMode = Boolean(screenId);
  const showChrome = mode === 'page' && !hidePageChrome;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [screenType, setScreenType] = useState<'STANDARD' | 'TRANSITION'>('STANDARD');
  const [selectedFieldSchemeId, setSelectedFieldSchemeId] = useState('');
  const [fieldSchemeFilter, setFieldSchemeFilter] = useState('');
  const [filteredSchemes, setFilteredSchemes] = useState<any[]>([]);
  const [fieldSchemes, setFieldSchemes] = useState<any[]>([]);
  const [availableFields, setAvailableFields] = useState<FieldDefinition[]>([]);
  const [allFields, setAllFields] = useState<FieldDefinition[]>([]);
  const [screenFields, setScreenFields] = useState<ScreenField[]>([]);
  const [fieldConfigurations, setFieldConfigurations] = useState<Record<string, FieldConfiguration>>({});
  const [resourceUpdatedAt, setResourceUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedFieldForConfig, setSelectedFieldForConfig] = useState<ScreenField | null>(null);
  const [showSchemeDropdown, setShowSchemeDropdown] = useState(false);

  const effectiveFieldSchemeId = fieldSchemeIdProp || selectedFieldSchemeId;
  const inputsDisabled = readOnly;

  useEffect(() => {
    if (apiMode === 'admin') {
      fetchFieldSchemes();
      fetchAllFields();
    }
    if (isEditMode && screenId) {
      fetchScreen();
    } else if (!isEditMode) {
      setLoading(false);
    }
  }, [screenId, apiMode, workspaceId, isEditMode]);

  useEffect(() => {
    if (apiMode === 'workspace' && workspaceId && effectiveFieldSchemeId) {
      fetchWorkspaceSchemeFields(effectiveFieldSchemeId);
    }
  }, [apiMode, workspaceId, effectiveFieldSchemeId]);

  useEffect(() => {
    if (screenType === 'STANDARD' && allFields.length > 0 && screenFields.length === 0 && !isEditMode && apiMode === 'admin') {
      const systemFieldKeys = [
        'SUMMARY', 'DESCRIPTION', 'REPORTER', 'ASSIGNEE', 'PARENT',
        'PRIORITY', 'LABELS', 'DUE_DATE', 'START_DATE', 'RESOLUTION',
      ];

      const newFields: ScreenField[] = [];

      systemFieldKeys.forEach((key, index) => {
        const field = allFields.find((f) => f.key === key);
        if (field) {
          newFields.push({
            fieldId: field.id,
            field,
            required: key === 'SUMMARY',
            isLocked: true,
            orderIndex: index,
          });
        }
      });

      if (newFields.length > 0) {
        setScreenFields(newFields);
      }
    }
  }, [screenType, allFields, isEditMode, apiMode]);

  useEffect(() => {
    if (apiMode === 'admin' && selectedFieldSchemeId) {
      fetchFieldsForScheme(selectedFieldSchemeId);
    }
  }, [selectedFieldSchemeId, apiMode]);

  useEffect(() => {
    handleSchemeFilter(fieldSchemeFilter);
  }, [fieldSchemeFilter, fieldSchemes]);

  const authHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchFieldSchemes = async () => {
    try {
      const response = await fetch(`${base}/api/workspace-settings/field-schemes`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setFieldSchemes(data);
      setFilteredSchemes(data);
    } catch {
      console.error('Failed to fetch field schemes');
    }
  };

  const fetchAllFields = async () => {
    try {
      const response = await fetch(`${base}/api/workspace-settings/fields`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAllFields(data);
    } catch {
      console.error('Failed to fetch all fields');
    }
  };

  const fetchWorkspaceSchemeFields = async (schemeId: string) => {
    if (!workspaceId) return;
    try {
      const response = await fetch(
        `${base}/api/workspaces/${workspaceId}/activity-field-schemes/${schemeId}`,
        { headers: authHeaders() },
      );
      if (!response.ok) throw new Error();
      const scheme = await response.json();
      const fields = (scheme.fields || []).map((f: any) => f.field);
      setAvailableFields(fields);
      setAllFields(fields);
    } catch {
      console.error('Failed to fetch workspace field scheme fields');
    }
  };

  const handleSchemeFilter = (value: string) => {
    setFieldSchemeFilter(value);
    setShowSchemeDropdown(value.length > 0);
    const filtered = fieldSchemes.filter((scheme) =>
      scheme.name.toLowerCase().includes(value.toLowerCase()),
    );
    setFilteredSchemes(filtered);
  };

  const handleScreenTypeChange = (newType: 'STANDARD' | 'TRANSITION') => {
    if (inputsDisabled || isEditMode) return;
    setScreenType(newType);

    if (newType === 'STANDARD') {
      const systemFieldKeys = [
        'SUMMARY', 'DESCRIPTION', 'REPORTER', 'ASSIGNEE', 'PARENT',
        'PRIORITY', 'LABELS', 'DUE_DATE', 'START_DATE', 'RESOLUTION',
      ];

      const newFields: ScreenField[] = [];
      let orderIndex = screenFields.length;

      systemFieldKeys.forEach((key) => {
        const field = allFields.find((f) => f.key === key);
        if (field && !screenFields.find((sf) => sf.fieldId === field.id)) {
          newFields.push({
            fieldId: field.id,
            field,
            required: key === 'SUMMARY',
            isLocked: true,
            orderIndex: orderIndex++,
          });
        }
      });

      if (newFields.length > 0) {
        setScreenFields((prev) => [...prev, ...newFields]);
      }
    } else if (newType === 'TRANSITION') {
      setScreenFields((prev) =>
        prev.filter(
          (sf) =>
            ![
              'SUMMARY', 'DESCRIPTION', 'REPORTER', 'ASSIGNEE', 'PARENT',
              'PRIORITY', 'LABELS', 'DUE_DATE', 'START_DATE', 'RESOLUTION',
            ].includes(sf.field.key),
        ),
      );
    }
  };

  const fetchFieldsForScheme = async (schemeId: string) => {
    try {
      const response = await fetch(`${base}/api/workspace-settings/field-schemes/${schemeId}`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error();
      const scheme = await response.json();
      const fields = scheme.fields.map((f: any) => f.field);
      setAvailableFields(fields);
    } catch {
      console.error('Failed to fetch fields for scheme');
    }
  };

  const mapLoadedScreen = (data: any) => {
    setName(data.name);
    setDescription(data.description || '');
    setScreenType(data.screenType);
    if (data.fieldSchemeId) {
      setSelectedFieldSchemeId(data.fieldSchemeId);
    }
    setResourceUpdatedAt(data.updatedAt);

    const fields = (data.fields || []).map((f: any) => ({
      fieldId: f.field.id,
      field: f.field,
      orderIndex: f.orderIndex,
      required: f.required,
      isLocked: f.isLocked,
    }));
    setScreenFields(fields);
    setFieldConfigurations(buildFieldConfigurationsFromScreenFields(data.fields || []));
  };

  const fetchScreen = async () => {
    if (!screenId) return;
    try {
      const url =
        apiMode === 'workspace' && workspaceId
          ? `${base}/api/workspaces/${workspaceId}/activity-screens/${screenId}`
          : `${base}/api/workspace-settings/screens/${screenId}`;

      const response = await fetch(url, { headers: authHeaders() });
      if (!response.ok) throw new Error();
      const data = await response.json();
      mapLoadedScreen(data);
    } catch {
      console.error('Failed to fetch screen');
      showNotice({ variant: 'warning', message: 'Failed to load screen' });
    } finally {
      setLoading(false);
    }
  };

  const buildFieldsPayload = (lockedFromResponse?: any[]) => {
    let fieldsPayload = screenFields.map((f) => ({
      fieldId: f.fieldId,
      orderIndex: f.orderIndex,
      required: f.required,
      isLocked: f.isLocked,
    }));

    if (screenType === 'STANDARD' && Array.isArray(lockedFromResponse)) {
      for (const locked of lockedFromResponse) {
        if (!locked?.isLocked || !locked.fieldId) continue;
        if (fieldsPayload.some((f) => f.fieldId === locked.fieldId)) continue;
        fieldsPayload.push({
          fieldId: locked.fieldId,
          orderIndex: fieldsPayload.length,
          required: Boolean(locked.required),
          isLocked: true,
        });
      }
    }

    return fieldsPayload;
  };

  const buildApiFieldConfigurations = () => {
    const out: Record<string, ReturnType<typeof fieldConfigurationToLayout>> = {};
    for (const [fieldId, config] of Object.entries(fieldConfigurations)) {
      out[fieldId] = fieldConfigurationToLayout(config);
    }
    return out;
  };

  const handleSave = async () => {
    if (readOnly) return;
    if (!name.trim()) {
      showNotice({ variant: 'warning', message: 'Please enter name' });
      return;
    }
    if (isEditMode && !resourceUpdatedAt) {
      showNotice({ variant: 'warning', message: 'Screen version is missing; reload and try again.' });
      return;
    }

    setSaving(true);
    try {
      if (apiMode === 'workspace' && workspaceId && screenId && resourceUpdatedAt) {
        const fieldsPayload = buildFieldsPayload();
        const response = await fetch(
          `${base}/api/workspaces/${workspaceId}/activity-screens/${screenId}`,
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
              fieldConfigurations: buildApiFieldConfigurations(),
              expectedUpdatedAt: resourceUpdatedAt,
            }),
          },
        );
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.message || error.error || 'Failed to save screen');
        }
        const updated = await response.json();
        setResourceUpdatedAt(updated.updatedAt);
        onSaved?.();
        return;
      }

      if (apiMode === 'admin') {
        if (isEditMode && screenId && resourceUpdatedAt) {
          const fieldsPayload = buildFieldsPayload();
          const response = await fetch(
            `${base}/api/workspace-settings/screens/${screenId}/field-configurations`,
            {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                ...authHeaders(),
              },
              body: JSON.stringify({
                name: name.trim(),
                description: description.trim() || null,
                fields: fieldsPayload,
                fieldConfigurations: buildApiFieldConfigurations(),
                expectedUpdatedAt: resourceUpdatedAt,
              }),
            },
          );
          if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error || error.message || 'Failed to save screen');
          }
          const updated = await response.json();
          setResourceUpdatedAt(updated.updatedAt);
          onSaved?.();
          return;
        }

        const metaUrl = `${base}/api/workspace-settings/screens`;
        const metaResponse = await fetch(metaUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
          },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            screenType,
          }),
        });

        if (!metaResponse.ok) {
          const error = await metaResponse.json();
          throw new Error(error.error);
        }

        const screenData = await metaResponse.json();
        const newScreenId = screenData.id;
        const fieldsPayload = buildFieldsPayload(screenData.fields);

        const fieldsResponse = await fetch(`${base}/api/workspace-settings/screens/${newScreenId}/fields`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
          },
          body: JSON.stringify({
            fields: fieldsPayload,
            expectedUpdatedAt: screenData.updatedAt,
          }),
        });

        if (!fieldsResponse.ok) {
          const error = await fieldsResponse.json();
          throw new Error(error.error || 'Failed to save fields');
        }

        const configPayload = buildApiFieldConfigurations();
        if (Object.keys(configPayload).length > 0) {
          const updatedScreen = await fieldsResponse.json();
          const configResponse = await fetch(
            `${base}/api/workspace-settings/screens/${newScreenId}/field-configurations`,
            {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                ...authHeaders(),
              },
              body: JSON.stringify({
                fields: fieldsPayload,
                fieldConfigurations: configPayload,
                expectedUpdatedAt: updatedScreen.updatedAt,
              }),
            },
          );
          if (!configResponse.ok) {
            console.warn('Failed to save field configurations for new screen');
          }
        }

        onSaved?.();
      }
    } catch (error: any) {
      console.error('Failed to save screen:', error);
      showNotice({ variant: 'warning', message: error.message || 'Failed to save screen' });
    } finally {
      setSaving(false);
    }
  };

  const addField = (field: FieldDefinition) => {
    if (inputsDisabled) return;
    if (screenFields.find((f) => f.fieldId === field.id)) return;

    const newField: ScreenField = {
      fieldId: field.id,
      field,
      orderIndex: screenFields.length,
      required: false,
      isLocked: false,
    };

    setScreenFields([...screenFields, newField]);
  };

  const removeField = (fieldId: string) => {
    if (inputsDisabled) return;
    const field = screenFields.find((f) => f.fieldId === fieldId);
    if (field?.isLocked) {
      showNotice({ variant: 'warning', message: 'Locked fields cannot be removed' });
      return;
    }
    setScreenFields(screenFields.filter((f) => f.fieldId !== fieldId));
  };

  const toggleRequired = (fieldId: string) => {
    if (inputsDisabled) return;
    setScreenFields(
      screenFields.map((f) => {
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

    const oldIndex = screenFields.findIndex((f) => f.fieldId === active.id);
    const newIndex = screenFields.findIndex((f) => f.fieldId === over.id);

    const reordered = [...screenFields];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(newIndex, 0, moved);

    const updated = reordered.map((f, i) => ({ ...f, orderIndex: i }));
    setScreenFields(updated);
  };

  const getAvailableForSelection = () => {
    const pool =
      apiMode === 'workspace' || selectedFieldSchemeId ? availableFields : allFields;
    return pool.filter((field) => !screenFields.find((sf) => sf.fieldId === field.id));
  };

  const handleIncludeAll = () => {
    if (inputsDisabled) return;
    const fieldsToAdd = getAvailableForSelection();
    const newScreenFields = fieldsToAdd.map((field, index) => ({
      fieldId: field.id,
      field,
      orderIndex: screenFields.length + index,
      required: false,
      isLocked: false,
    }));
    setScreenFields([...screenFields, ...newScreenFields]);
  };

  const handleConfigureField = (screenField: ScreenField) => {
    if (inputsDisabled) return;
    setSelectedFieldForConfig(screenField);
    setShowConfigModal(true);
  };

  const updateFieldConfiguration = (fieldId: string, config: FieldConfiguration) => {
    setFieldConfigurations((prev) => ({
      ...prev,
      [fieldId]: config,
    }));
  };

  const handleSchemeSelect = (schemeId: string) => {
    if (inputsDisabled) return;
    setSelectedFieldSchemeId(schemeId);
    setFieldSchemeFilter('');
    setShowSchemeDropdown(false);
  };

  const handleClearFilter = () => {
    if (inputsDisabled) return;
    setSelectedFieldSchemeId('');
    setFieldSchemeFilter('');
    setShowSchemeDropdown(false);
  };

  const showFieldBuilder = useMemo(() => {
    return availableFields.length > 0 || allFields.length > 0 || screenFields.length > 0;
  }, [availableFields.length, allFields.length, screenFields.length]);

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
          saveLabel="Save Screen"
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

  const fieldPanels = showFieldBuilder ? (
    <div style={mode === 'modal' ? modalColumnsStyle : columnsContainerStyle}>
      {apiMode === 'admin' && !readOnly && (
        <AvailableFieldsPanel
          fieldSchemeFilter={fieldSchemeFilter}
          onFilterChange={setFieldSchemeFilter}
          showSchemeDropdown={showSchemeDropdown}
          filteredSchemes={filteredSchemes}
          selectedFieldSchemeId={selectedFieldSchemeId}
          fieldSchemes={fieldSchemes}
          onSchemeSelect={handleSchemeSelect}
          onClearFilter={handleClearFilter}
          availableForSelection={getAvailableForSelection()}
          onAddField={addField}
          onIncludeAll={handleIncludeAll}
          fillHeight={mode === 'modal'}
        />
      )}
      {apiMode === 'workspace' && !readOnly && (
        <AvailableFieldsPanel
          fieldSchemeFilter=""
          onFilterChange={() => undefined}
          showSchemeDropdown={false}
          filteredSchemes={[]}
          selectedFieldSchemeId={effectiveFieldSchemeId}
          fieldSchemes={[]}
          onSchemeSelect={() => undefined}
          onClearFilter={() => undefined}
          availableForSelection={getAvailableForSelection()}
          onAddField={addField}
          onIncludeAll={handleIncludeAll}
          fillHeight={mode === 'modal'}
        />
      )}

      <ScreenFieldsPanel
        screenFields={screenFields}
        fieldConfigurations={fieldConfigurations}
        onDragEnd={handleDragEnd}
        onRemove={removeField}
        onToggleRequired={toggleRequired}
        onConfigure={handleConfigureField}
        onCancel={onCancel}
        onSave={handleSave}
        saving={saving}
        nameValid={!!name.trim()}
        readOnly={readOnly}
        hideFooter={mode === 'modal'}
        fillHeight={mode === 'modal'}
      />
    </div>
  ) : null;

  const configModal =
    showConfigModal && selectedFieldForConfig ? (
      <FieldConfigurationModal
        field={selectedFieldForConfig.field}
        configuration={
          fieldConfigurations[selectedFieldForConfig.fieldId] || {
            defaultValue: '',
            requiredTo: 'none',
            hideToCreation: 'none',
            hideToView: 'none',
            editableBy: 'all',
          }
        }
        onSave={(config) => updateFieldConfiguration(selectedFieldForConfig.fieldId, config)}
        onClose={() => {
          setShowConfigModal(false);
          setSelectedFieldForConfig(null);
        }}
      />
    ) : null;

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
          saveLabel="Save Screen"
          onSave={handleSave}
          saving={saving}
          saveEnabled={!!name.trim()}
        >
          {fieldPanels}
        </ConfigurationEditorModal>
        {configModal}
      </>
    );
  }

  return (
    <div style={containerStyle}>
      {showChrome && (
        <div style={headerStyle}>
          <button type="button" onClick={onCancel} style={backBtnStyle}>
            <ArrowLeft size={20} />
            Back to Screens
          </button>
        </div>
      )}

      {showChrome && (
        <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 24 }}>
          {isEditMode ? 'Edit Screen' : 'Create Screen'}
        </h2>
      )}

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Screen Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Story Screen"
            style={inputStyle}
            disabled={inputsDisabled}
            readOnly={inputsDisabled}
          />
        </div>

        <div style={fieldStyle}>
          <label style={labelStyle}>Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
            style={inputStyle}
            disabled={inputsDisabled}
            readOnly={inputsDisabled}
          />
        </div>
      </div>

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Screen Type *</label>
          {isEditMode ? (
            <div style={{ ...inputStyle, background: '#F9FAFB', color: '#344054' }}>{screenType}</div>
          ) : (
            <select
              value={screenType}
              onChange={(e) => handleScreenTypeChange(e.target.value as 'STANDARD' | 'TRANSITION')}
              style={selectStyle}
              disabled={inputsDisabled}
            >
              <option value="STANDARD">Standard</option>
              <option value="TRANSITION">Transition</option>
            </select>
          )}
          {isEditMode && (
            <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>
              Type cannot be changed after creation
            </div>
          )}
        </div>
      </div>

      {fieldPanels}
      {configModal}
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: '24px 32px', maxWidth: 1400 };
const modalContainerStyle: React.CSSProperties = { padding: 0, maxWidth: '100%' };
const headerStyle: React.CSSProperties = { marginBottom: 24 };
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
  gridTemplateColumns: '1fr 1fr',
  gap: 16,
  marginBottom: 24,
};
const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 14, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
};
const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
  background: 'var(--ng-surface-panel, #fff)',
};
const columnsContainerStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 2fr',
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