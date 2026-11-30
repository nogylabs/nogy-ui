import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import ConfigurationEditorModal from '../../../shared/components/settings/ConfigurationEditorModal';
import SearchableSingleSelect, {
  sharedUsageIfShared,
} from '../../../shared/components/SearchableSingleSelect';
import { showNotice } from '../../../shared/components/notice';
import ScreenMappingTable from './ScreenMappingTable';
import ScreenFieldsPreviewModal from './ScreenFieldsPreviewModal';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon: string;
  color: string;
};

type ScreenRow = {
  id: string;
  name: string;
  fields?: Array<{
    required?: boolean;
    field?: { id: string; name: string; type?: string; isSystem?: boolean };
  }>;
};

type NamedScheme = { id: string; name: string };

type ScreenMapping = { activityTypeId: string; screenId: string };

type Props = {
  isOpen: boolean;
  schemeId?: string | null;
  workspaceId?: string;
  /** Prefill / lock type scheme (workspace context). */
  initialTypeSchemeId?: string | null;
  readOnly?: boolean;
  banner?: ReactNode;
  onClose: () => void;
  onSaved: () => void;
};

export default function ScreenSchemeEditorModal({
  isOpen,
  schemeId,
  workspaceId,
  initialTypeSchemeId,
  readOnly = false,
  banner,
  onClose,
  onSaved,
}: Props) {
  const isEditMode = Boolean(schemeId);
  const withWorkspace = <T extends Record<string, unknown>>(payload: T): T & { workspaceId?: string } =>
    workspaceId ? { ...payload, workspaceId } : payload;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTypeSchemeId, setSelectedTypeSchemeId] = useState<string | null>(null);
  const [selectedFieldSchemeId, setSelectedFieldSchemeId] = useState<string | null>(null);
  const [typeSchemes, setTypeSchemes] = useState<NamedScheme[]>([]);
  const [fieldSchemes, setFieldSchemes] = useState<NamedScheme[]>([]);
  const [activityTypes, setActivityTypes] = useState<ActivityType[]>([]);
  const [screens, setScreens] = useState<ScreenRow[]>([]);
  const [mappings, setMappings] = useState<ScreenMapping[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ screenName: string; fields: Array<{
    id: string;
    name: string;
    type?: string;
    isSystem?: boolean;
    required?: boolean;
  }> } | null>(null);

  const authHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setDescription('');
    setSelectedTypeSchemeId(initialTypeSchemeId || null);
    setSelectedFieldSchemeId(null);
    setActivityTypes([]);
    setMappings([]);
    setProgressLabel(null);
    setPreview(null);
    void bootstrap();
  }, [isOpen, schemeId, initialTypeSchemeId]);

  useEffect(() => {
    if (!isOpen || !selectedTypeSchemeId) {
      setActivityTypes([]);
      return;
    }
    void loadTypesForScheme(selectedTypeSchemeId);
  }, [isOpen, selectedTypeSchemeId]);

  const bootstrap = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchTypeSchemes(), fetchFieldSchemes(), fetchScreens()]);
      if (schemeId) await fetchScheme(schemeId);
      else if (initialTypeSchemeId) setSelectedTypeSchemeId(initialTypeSchemeId);
    } finally {
      setLoading(false);
    }
  };

  const fetchTypeSchemes = async () => {
    const res = await fetch(`${base}/api/workspace-settings/activity-schemes`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    const data = await res.json();
    setTypeSchemes(
      (Array.isArray(data) ? data : []).map((s: any) => ({ id: s.id, name: s.name }))
    );
  };

  const fetchFieldSchemes = async () => {
    const res = await fetch(`${base}/api/workspace-settings/field-schemes`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    const data = await res.json();
    setFieldSchemes(
      (Array.isArray(data) ? data : []).map((s: any) => ({ id: s.id, name: s.name }))
    );
  };

  const fetchScreens = async () => {
    const res = await fetch(`${base}/api/workspace-settings/screens?screenType=STANDARD`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    const data = await res.json();
    setScreens(Array.isArray(data) ? data : []);
  };

  const loadTypesForScheme = async (typeSchemeId: string) => {
    const res = await fetch(`${base}/api/workspace-settings/activity-schemes/${typeSchemeId}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) {
      setActivityTypes([]);
      return;
    }
    const scheme = await res.json();
    const types: ActivityType[] = [];
    for (const level of scheme.levels || []) {
      for (const a of level.assignments || []) {
        if (a.type) {
          types.push({
            id: a.type.id,
            key: a.type.key,
            name: a.type.name,
            icon: a.type.icon || '',
            color: a.type.color || '#6C8EBF',
          });
        }
      }
    }
    setActivityTypes(types);
  };

  const fetchScheme = async (id: string) => {
    const res = await fetch(`${base}/api/workspace-settings/screen-schemes/${id}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load screen scheme');
    const scheme = await res.json();
    setName(scheme.name || '');
    setDescription(scheme.description || '');
    setSelectedTypeSchemeId(scheme.activityTypeSchemeId || scheme.activityTypeScheme?.id || null);
    setSelectedFieldSchemeId(scheme.fieldSchemeId || scheme.fieldScheme?.id || null);
    setMappings(
      (scheme.assignments || []).map((a: any) => ({
        activityTypeId: a.activityTypeId || a.activityType?.id,
        screenId: a.screenId || a.screen?.id,
      }))
    );
  };

  const typeSchemeOptions = useMemo(
    () =>
      typeSchemes.map((s: any) => {
        const count =
          s.usageCount ??
          Math.max(
            s._count?.workspaces || 0,
            s._count?.flowSchemas || 0,
            s._count?.screenSchemes || 0
          );
        return {
          id: s.id,
          label: s.name,
          sharedUsage: sharedUsageIfShared('Activity type scheme', count, 'workspaces'),
        };
      }),
    [typeSchemes]
  );
  const fieldSchemeOptions = useMemo(
    () =>
      fieldSchemes.map((s: any) => {
        const count = s.usageCount ?? s._count?.screenSchemes ?? 0;
        return {
          id: s.id,
          label: s.name,
          sharedUsage: sharedUsageIfShared('Field scheme', count, 'screen schemes'),
        };
      }),
    [fieldSchemes]
  );

  const updateMapping = (activityTypeId: string, screenId: string) => {
    setMappings((prev) => {
      const rest = prev.filter((m) => m.activityTypeId !== activityTypeId);
      if (!screenId) return rest;
      return [...rest, { activityTypeId, screenId }];
    });
  };

  const canSave =
    Boolean(name.trim()) &&
    Boolean(selectedTypeSchemeId) &&
    Boolean(selectedFieldSchemeId) &&
    activityTypes.length > 0 &&
    activityTypes.every((t) => mappings.some((m) => m.activityTypeId === t.id && m.screenId));

  const openPreview = (screenId: string) => {
    const screen = screens.find((s) => s.id === screenId);
    if (!screen) return;
    const fields = (screen.fields || []).map((row) => ({
      id: row.field?.id || '',
      name: row.field?.name || 'Field',
      type: row.field?.type,
      isSystem: row.field?.isSystem,
      required: row.required,
    })).filter((f) => f.id);
    setPreview({ screenName: screen.name, fields });
  };

  const persist = async () => {
    if (!canSave) {
      showNotice({ variant: 'warning', message: 'Name, schemes, and full type→screen mapping are required' });
      return;
    }
    setSaving(true);
    setProgressLabel(isEditMode ? 'Updating scheme…' : 'Creating scheme…');
    try {
      let id = schemeId || '';
      if (!isEditMode) {
        const res = await fetch(`${base}/api/workspace-settings/screen-schemes`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim() || null,
            activityTypeSchemeId: selectedTypeSchemeId,
            fieldSchemeId: selectedFieldSchemeId,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to create screen scheme');
        }
        const created = await res.json();
        id = created.id;
      } else {
        const res = await fetch(`${base}/api/workspace-settings/screen-schemes/${id}`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify(
            withWorkspace({
              name: name.trim(),
              description: description.trim() || null,
              activityTypeSchemeId: selectedTypeSchemeId,
              fieldSchemeId: selectedFieldSchemeId,
            })
          ),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || err.message || 'Failed to update screen scheme');
        }
      }

      setProgressLabel('Saving assignments…');
      const assignRes = await fetch(`${base}/api/workspace-settings/screen-schemes/${id}/assignments`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(
          withWorkspace({
            assignments: mappings.map((m) => ({
              activityTypeId: m.activityTypeId,
              screenId: m.screenId,
            })),
          })
        ),
      });
      if (!assignRes.ok) {
        const err = await assignRes.json().catch(() => ({}));
        throw new Error(err.error || err.message || 'Failed to save assignments');
      }

      setProgressLabel('Done');
      onSaved();
      onClose();
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to save screen scheme' });
    } finally {
      setSaving(false);
      setProgressLabel(null);
    }
  };

  if (!isOpen) return null;

  const lockTypeScheme = Boolean(isEditMode || initialTypeSchemeId);

  return (
    <>
      <ConfigurationEditorModal
        isOpen={isOpen}
        onClose={onClose}
        name={name}
        description={description}
        onNameChange={setName}
        onDescriptionChange={setDescription}
        readOnly={readOnly}
        banner={banner}
        saveLabel="Save"
        onSave={() => void persist()}
        saving={saving}
        saveEnabled={!readOnly && canSave && !loading}
      >
        {loading ? (
          <div style={{ padding: 24, color: '#667085' }}>Loading…</div>
        ) : (
          <div style={columnsStyle}>
            <div style={leftColStyle}>
              <label style={labelStyle}>Activity Type Scheme</label>
              <SearchableSingleSelect
                options={typeSchemeOptions}
                value={selectedTypeSchemeId}
                onChange={(id) => {
                  if (lockTypeScheme && isEditMode) return;
                  setSelectedTypeSchemeId(id);
                  setMappings([]);
                }}
                placeholder="Select activity type scheme…"
                searchPlaceholder="Search type schemes…"
                disabled={readOnly || (lockTypeScheme && isEditMode)}
              />
              <label style={{ ...labelStyle, marginTop: 16 }}>Field Scheme</label>
              <SearchableSingleSelect
                options={fieldSchemeOptions}
                value={selectedFieldSchemeId}
                onChange={setSelectedFieldSchemeId}
                placeholder="Select field scheme…"
                searchPlaceholder="Search field schemes…"
                disabled={readOnly || isEditMode}
              />
              <p style={{ margin: '12px 0 0', fontSize: 12, color: '#667085', lineHeight: 1.5 }}>
                Types from the selected type scheme appear in the mapping table. Eye previews screen fields
                without editing.
              </p>
            </div>
            <div style={rightColStyle}>
              {activityTypes.length > 0 ? (
                <ScreenMappingTable
                  activityTypes={activityTypes}
                  screens={screens}
                  mappings={mappings}
                  onUpdateMapping={updateMapping}
                  onPreviewScreen={openPreview}
                  compact
                  readOnly={readOnly}
                />
              ) : (
                <div style={emptyPanelStyle}>
                  {selectedTypeSchemeId
                    ? 'No activity types in this scheme.'
                    : 'Select an activity type scheme to configure mappings.'}
                </div>
              )}
            </div>
          </div>
        )}
      </ConfigurationEditorModal>

      <ScreenFieldsPreviewModal
        isOpen={Boolean(preview)}
        screenName={preview?.screenName || ''}
        fields={preview?.fields || []}
        onClose={() => setPreview(null)}
      />

      {progressLabel ? (
        <div style={progressOverlayStyle}>
          <div style={progressCardStyle}>
            <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>{progressLabel}</div>
          </div>
        </div>
      ) : null}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </>
  );
}

const columnsStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(220px, 33%) minmax(0, 67%)',
  gap: 20,
  flex: 1,
  minHeight: 0,
  height: '100%',
};
const leftColStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', minHeight: 0 };
const rightColStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  overflow: 'hidden',
};
const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  marginBottom: 8,
  textTransform: 'uppercase',
  letterSpacing: '0.4px',
};
const emptyPanelStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px dashed #EAECF0',
  borderRadius: 8,
  color: '#667085',
  fontSize: 13,
  padding: 24,
  textAlign: 'center',
};
const progressOverlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 2200,
  background: 'rgba(0,0,0,0.35)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
const progressCardStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  padding: '28px 36px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 12,
  boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
};
