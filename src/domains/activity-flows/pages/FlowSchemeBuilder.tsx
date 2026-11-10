import { useEffect, useState } from 'react';
const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import FlowMappingTable from '../components/FlowMappingTable';
import FlowPreviewModal from '../components/FlowPreviewModal';
import { showNotice } from '../../../shared/components/notice';

type ActivityType = {
  id: string;
  key: string;
  name: string;
  icon: string;
  color: string;
};

type ActivityFlow = {
  id: string;
  name: string;
  version: number;
  isDraft: boolean;
  updatedAt: string;
};

type ActivityTypeScheme = {
  id: string;
  name: string;
};

type FlowMapping = {
  activityTypeId: string;
  flowId: string;
};

export default function FlowSchemeBuilder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditMode = id && id !== 'new';

  const [name, setName] = useState('');
  const [selectedTypeSchemeId, setSelectedTypeSchemeId] = useState('');
  const [typeSchemes, setTypeSchemes] = useState<ActivityTypeScheme[]>([]);
  const [activityTypes, setActivityTypes] = useState<ActivityType[]>([]);
  const [flows, setFlows] = useState<ActivityFlow[]>([]);
  const [mappings, setMappings] = useState<FlowMapping[]>([]);
  
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [previewFlowId, setPreviewFlowId] = useState<string | null>(null);

  useEffect(() => {
    fetchTypeSchemes();
    fetchFlows();
    if (isEditMode) {
      fetchSchema();
    }
  }, [id]);

  useEffect(() => {
    if (selectedTypeSchemeId) {
      fetchTypesForScheme(selectedTypeSchemeId);
    }
  }, [selectedTypeSchemeId]);

  const fetchTypeSchemes = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch type schemes');
      const data = await response.json();
      setTypeSchemes(data);
    } catch (error) {
      console.error('Failed to fetch type schemes:', error);
    }
  };

  const fetchFlows = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flows`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch flows');
      const data = await response.json();
      setFlows(data.filter((f: ActivityFlow) => !f.isDraft));
    } catch (error) {
      console.error('Failed to fetch flows:', error);
    }
  };

  const fetchTypesForScheme = async (schemeId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch scheme details');
      const scheme = await response.json();

      const types: ActivityType[] = [];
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

      if (!isEditMode && types.length > 0 && flows.length > 0) {
        const mostRecentFlow = [...flows].sort((a, b) => 
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )[0];

        const autoMappings = types.map(type => ({
          activityTypeId: type.id,
          flowId: mostRecentFlow.id,
        }));
        setMappings(autoMappings);
      }
    } catch (error) {
      console.error('Failed to fetch types for scheme:', error);
    }
  };

  const fetchSchema = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/workspace-settings/activity-flow-schemas/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch schema');
      const data = await response.json();

      setName(data.name);
      setSelectedTypeSchemeId(data.activityTypeSchemeId);
      
      const existingMappings = data.assignments.map((a: any) => ({
        activityTypeId: a.activityTypeId,
        flowId: a.flowId,
      }));
      setMappings(existingMappings);
    } catch (error) {
      console.error('Failed to fetch schema:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showNotice({ variant: 'warning', message: 'Please enter a schema name' });
      return;
    }

    if (!selectedTypeSchemeId) {
      showNotice({ variant: 'warning', message: 'Please select an Activity Type Scheme' });
      return;
    }

    if (mappings.length !== activityTypes.length) {
      showNotice({ variant: 'warning', message: 'All activity types must be mapped to a flow' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const payload = {
        name: name.trim(),
        activityTypeSchemeId: selectedTypeSchemeId,
        assignments: mappings,
      };

      const url = isEditMode
        ? `${base}/api/workspace-settings/activity-flow-schemas/${id}`
        : `${base}/api/workspace-settings/activity-flow-schemas`;

      const method = isEditMode ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to save schema');
      }

      navigate('/settings/activity-flow-schemes');
    } catch (error: any) {
      console.error('Failed to save schema:', error);
      showNotice({ variant: 'warning', message: error.message || 'Failed to save schema' });
    } finally {
      setSaving(false);
    }
  };

  const updateMapping = (activityTypeId: string, flowId: string) => {
    setMappings(prev => {
      const existing = prev.find(m => m.activityTypeId === activityTypeId);
      if (existing) {
        return prev.map(m => m.activityTypeId === activityTypeId ? { ...m, flowId } : m);
      } else {
        return [...prev, { activityTypeId, flowId }];
      }
    });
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
        <button onClick={() => navigate('/settings/activity-flow-schemes')} style={backBtnStyle}>
          <ArrowLeft size={20} />
          Back to Activity Flow Schemes
        </button>
      </div>

      <h2 style={{ fontSize: 24, fontWeight: 600, marginBottom: 24 }}>
        {isEditMode ? 'Edit Activity Flow Schema' : 'Create Activity Flow Schema'}
      </h2>

      <div style={sectionStyle}>
        <div style={fieldStyle}>
          <label style={labelStyle}>Schema Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Software Development Flows"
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
            <option value="">Select a scheme...</option>
            {typeSchemes.map(scheme => (
              <option key={scheme.id} value={scheme.id}>
                {scheme.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activityTypes.length > 0 && (
        <FlowMappingTable
          activityTypes={activityTypes}
          flows={flows}
          mappings={mappings}
          onUpdateMapping={updateMapping}
          onPreviewFlow={(flowId) => setPreviewFlowId(flowId)}
        />
      )}

      <div style={actionsStyle}>
        <button onClick={() => navigate('/settings/activity-flow-schemes')} style={cancelBtnStyle}>
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving || !name.trim() || !selectedTypeSchemeId || mappings.length !== activityTypes.length}
          style={{
            ...saveBtnStyle,
            opacity: (!name.trim() || !selectedTypeSchemeId || mappings.length !== activityTypes.length) ? 0.5 : 1,
          }}
        >
          {saving ? 'Saving...' : 'Save Schema'}
        </button>
      </div>

      {previewFlowId && (
        <FlowPreviewModal
          flowId={previewFlowId}
          onClose={() => setPreviewFlowId(null)}
        />
      )}
    </div>
  );
}

const containerStyle: React.CSSProperties = { padding: '24px 32px', maxWidth: 1200 };
const headerStyle: React.CSSProperties = { marginBottom: 24 };
const backBtnStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', background: 'none', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, color: '#344054', cursor: 'pointer' };
const sectionStyle: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 32 };
const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 14, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const selectStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' };
const actionsStyle: React.CSSProperties = { display: 'flex', gap: 12, justifyContent: 'flex-end', paddingTop: 24, borderTop: '1px solid #EAECF0' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
