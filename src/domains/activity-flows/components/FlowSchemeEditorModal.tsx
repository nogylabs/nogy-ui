import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import ConfigurationEditorModal from '../../../shared/components/settings/ConfigurationEditorModal';
import SearchableSingleSelect, {
  sharedUsageIfShared,
} from '../../../shared/components/SearchableSingleSelect';
import { showNotice } from '../../../shared/components/notice';
import FlowMappingTable from './FlowMappingTable';
import FlowStatusRemapStep, {
  allOrphansMapped,
  type FlowStatusRemap,
  type FlowStatusRemapOrphan,
} from './FlowStatusRemapStep';
import WorkflowModal from './WorkflowModal';

const base = (window as any)._env_?.REACT_APP_API_BASE_URL;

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
  latestPublishedVersionNumber?: number;
  usageCount?: number;
  _count?: { assignments?: number };
};

type ActivityTypeScheme = {
  id: string;
  name: string;
  usageCount?: number;
  _count?: { workspaces?: number; flowSchemas?: number; screenSchemes?: number };
};

type FlowMapping = {
  activityTypeId: string;
  flowId: string;
};

type Props = {
  isOpen: boolean;
  schemaId?: string | null;
  workspaceId?: string;
  readOnly?: boolean;
  banner?: ReactNode;
  onClose: () => void;
  onSaved: () => void;
};

type Step = 'edit' | 'remap';

export default function FlowSchemeEditorModal({
  isOpen,
  schemaId,
  workspaceId,
  readOnly = false,
  banner,
  onClose,
  onSaved,
}: Props) {
  const isEditMode = Boolean(schemaId);
  const workspaceQuery = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
  const withWorkspace = <T extends Record<string, unknown>>(payload: T): T & { workspaceId?: string } =>
    workspaceId ? { ...payload, workspaceId } : payload;

  const [step, setStep] = useState<Step>('edit');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTypeSchemeId, setSelectedTypeSchemeId] = useState<string | null>(null);
  const [typeSchemes, setTypeSchemes] = useState<ActivityTypeScheme[]>([]);
  const [activityTypes, setActivityTypes] = useState<ActivityType[]>([]);
  const [flows, setFlows] = useState<ActivityFlow[]>([]);
  const [mappings, setMappings] = useState<FlowMapping[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [orphans, setOrphans] = useState<FlowStatusRemapOrphan[]>([]);
  const [statusRemaps, setStatusRemaps] = useState<FlowStatusRemap[]>([]);
  const [flowPreview, setFlowPreview] = useState<{
    flowId: string;
    flowName: string;
    flowVersion: number;
    nodes: any[];
    transitions: any[];
  } | null>(null);

  const authHeaders = (): HeadersInit => {
    const token = localStorage.getItem('token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  useEffect(() => {
    if (!isOpen) return;
    setStep('edit');
    setOrphans([]);
    setStatusRemaps([]);
    setProgressLabel(null);
    setName('');
    setDescription('');
    setSelectedTypeSchemeId(null);
    setActivityTypes([]);
    setMappings([]);
    void bootstrap();
  }, [isOpen, schemaId]);

  useEffect(() => {
    if (!isOpen || !selectedTypeSchemeId) {
      if (!selectedTypeSchemeId) setActivityTypes([]);
      return;
    }
    void fetchTypesForScheme(selectedTypeSchemeId);
  }, [selectedTypeSchemeId, isOpen]);

  const canSaveEdit =
    Boolean(name.trim()) &&
    Boolean(selectedTypeSchemeId) &&
    activityTypes.length > 0 &&
    mappings.length === activityTypes.length &&
    mappings.every((m) => m.flowId);

  // Debounced impact preview so footer can show Next vs Save when activities are affected.
  useEffect(() => {
    if (!isOpen || !isEditMode || !schemaId || step !== 'edit') return;
    if (!canSaveEdit) {
      setOrphans([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `${base}/api/workspace-settings/activity-flow-schemas/${schemaId}/impact-preview`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders(),
            },
            body: JSON.stringify(withWorkspace({ assignments: mappings })),
          }
        );
        if (!response.ok || cancelled) return;
        const preview = await response.json();
        if (cancelled) return;
        if (preview.requiresRemap && Array.isArray(preview.orphans)) {
          setOrphans(preview.orphans);
          setStatusRemaps(
            preview.orphans
              .filter((o: FlowStatusRemapOrphan) => o.suggestedTargetStatusId)
              .map((o: FlowStatusRemapOrphan) => ({
                activityTypeId: o.activityTypeId,
                fromStatusId: o.currentStatusId,
                toStatusId: o.suggestedTargetStatusId as string,
              }))
          );
        } else {
          setOrphans([]);
          setStatusRemaps([]);
        }
      } catch {
        /* ignore preview errors while typing */
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, isEditMode, schemaId, step, mappings, canSaveEdit]);

  const bootstrap = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchTypeSchemes(), fetchFlows()]);
      if (schemaId) {
        await fetchSchema(schemaId);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchTypeSchemes = async () => {
    const response = await fetch(`${base}/api/workspace-settings/activity-schemes`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch type schemes');
    const data = await response.json();
    setTypeSchemes(data);
  };

  const fetchFlows = async () => {
    const response = await fetch(`${base}/api/workspace-settings/activity-flows`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error('Failed to fetch flows');
    const data = await response.json();
    setFlows(
      (data as any[])
        .filter((f) => !f.isDraft && (f.latestPublishedVersionNumber || 0) > 0)
        .map((f) => ({
          id: f.id,
          name: f.name,
          version: f.latestPublishedVersionNumber || 1,
          isDraft: false,
          updatedAt: f.updatedAt,
          latestPublishedVersionNumber: f.latestPublishedVersionNumber,
          usageCount: f.usageCount ?? f._count?.assignments ?? 0,
          _count: f._count,
        }))
    );
  };

  const fetchTypesForScheme = async (schemeId: string) => {
    try {
      const response = await fetch(`${base}/api/workspace-settings/activity-schemes/${schemeId}`, {
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error('Failed to fetch scheme details');
      const scheme = await response.json();

      const types: ActivityType[] = [];
      if (scheme.levels) {
        for (const level of scheme.levels) {
          if (level.assignments) {
            for (const assignment of level.assignments) {
              const activityType = assignment.type || assignment.activityType;
              if (activityType && !types.find((t) => t.id === activityType.id)) {
                types.push(activityType);
              }
            }
          }
        }
      }

      setActivityTypes(types);

      setMappings((prev) => {
        if (isEditMode && prev.length > 0) {
          const typeIds = new Set(types.map((t) => t.id));
          return prev.filter((m) => typeIds.has(m.activityTypeId));
        }
        if (!isEditMode && types.length > 0 && flows.length > 0) {
          const mostRecentFlow = [...flows].sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          )[0];
          return types.map((type) => ({
            activityTypeId: type.id,
            flowId: mostRecentFlow.id,
          }));
        }
        return prev;
      });
    } catch (error) {
      console.error('Failed to fetch types for scheme:', error);
    }
  };

  const fetchSchema = async (id: string) => {
    const response = await fetch(
      `${base}/api/workspace-settings/activity-flow-schemas/${id}${workspaceQuery}`,
      {
        headers: authHeaders(),
      }
    );
    if (!response.ok) throw new Error('Failed to fetch schema');
    const data = await response.json();
    setName(data.name || '');
    setDescription(data.description || '');
    setSelectedTypeSchemeId(data.activityTypeSchemeId || null);
    setMappings(
      (data.assignments || []).map((a: any) => ({
        activityTypeId: a.activityTypeId,
        flowId: a.flowId,
      }))
    );
  };

  const updateMapping = (activityTypeId: string, flowId: string) => {
    setMappings((prev) => {
      const existing = prev.find((m) => m.activityTypeId === activityTypeId);
      if (existing) {
        return prev.map((m) => (m.activityTypeId === activityTypeId ? { ...m, flowId } : m));
      }
      return [...prev, { activityTypeId, flowId }];
    });
  };

  const typeSchemeOptions = useMemo(
    () =>
      typeSchemes.map((s) => {
        const count =
          s.usageCount ??
          Math.max(
            s._count?.workspaces || 0,
            s._count?.flowSchemas || 0,
            s._count?.screenSchemes || 0
          );
        const usedByLabel =
          (s._count?.workspaces || 0) >= (s._count?.flowSchemas || 0) &&
          (s._count?.workspaces || 0) >= (s._count?.screenSchemes || 0)
            ? 'workspaces'
            : (s._count?.flowSchemas || 0) >= (s._count?.screenSchemes || 0)
              ? 'flow schemes'
              : 'screen schemes';
        return {
          id: s.id,
          label: s.name,
          sharedUsage: sharedUsageIfShared('Activity type scheme', count, usedByLabel),
        };
      }),
    [typeSchemes]
  );

  const previewFlow = async (flowId: string) => {
    const flow = flows.find((f) => f.id === flowId);
    if (!flow) return;
    const version = flow.latestPublishedVersionNumber || flow.version;
    try {
      const response = await fetch(
        `${base}/api/workspace-settings/activity-flows/${flowId}?version=${version}`,
        { headers: authHeaders(), credentials: 'include' }
      );
      if (!response.ok) {
        showNotice({ variant: 'warning', message: 'Failed to load published workflow' });
        return;
      }
      const data = await response.json();
      setFlowPreview({
        flowId,
        flowName: data.name || flow.name,
        flowVersion: version,
        nodes: data.nodes || [],
        transitions: data.transitions || [],
      });
    } catch {
      showNotice({ variant: 'warning', message: 'Failed to load workflow preview' });
    }
  };

  const persist = async (remaps: FlowStatusRemap[]) => {
    setSaving(true);
    setProgressLabel(remaps.length ? 'Applying status remaps…' : 'Saving flow scheme…');
    try {
      const payload = withWorkspace({
        name: name.trim(),
        description: description.trim() || null,
        activityTypeSchemeId: selectedTypeSchemeId,
        assignments: mappings,
        ...(remaps.length ? { statusRemaps: remaps } : {}),
      });

      const url = isEditMode
        ? `${base}/api/workspace-settings/activity-flow-schemas/${schemaId}`
        : `${base}/api/workspace-settings/activity-flow-schemas`;
      const method = isEditMode ? 'PATCH' : 'POST';

      setProgressLabel('Saving configuration…');
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to save schema');
      }

      setProgressLabel('Done');
      onSaved();
      onClose();
    } catch (error: any) {
      console.error(error);
      showNotice({ variant: 'warning', message: error.message || 'Failed to save schema' });
    } finally {
      setSaving(false);
      setProgressLabel(null);
    }
  };

  const handlePrimary = async () => {
    if (step === 'remap') {
      if (!allOrphansMapped(orphans, statusRemaps)) {
        showNotice({ variant: 'warning', message: 'Select a target status for every row' });
        return;
      }
      await persist(statusRemaps);
      return;
    }

    if (!canSaveEdit) {
      showNotice({ variant: 'warning', message: 'Complete name, type scheme, and all flow mappings' });
      return;
    }

    if (orphans.length > 0) {
      setStep('remap');
      return;
    }

    if (!isEditMode || !schemaId) {
      await persist([]);
      return;
    }

    // Final impact check in case debounce has not finished.
    setSaving(true);
    setProgressLabel('Checking impact…');
    try {
      const response = await fetch(
        `${base}/api/workspace-settings/activity-flow-schemas/${schemaId}/impact-preview`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
          },
          body: JSON.stringify(withWorkspace({ assignments: mappings })),
        }
      );
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || 'Failed to preview impact');
      }
      const preview = await response.json();
      if (preview.requiresRemap && Array.isArray(preview.orphans) && preview.orphans.length > 0) {
        setOrphans(preview.orphans);
        setStatusRemaps(
          preview.orphans
            .filter((o: FlowStatusRemapOrphan) => o.suggestedTargetStatusId)
            .map((o: FlowStatusRemapOrphan) => ({
              activityTypeId: o.activityTypeId,
              fromStatusId: o.currentStatusId,
              toStatusId: o.suggestedTargetStatusId as string,
            }))
        );
        setStep('remap');
        setSaving(false);
        setProgressLabel(null);
        return;
      }
      await persist([]);
    } catch (error: any) {
      showNotice({ variant: 'warning', message: error.message || 'Failed to check impact' });
      setSaving(false);
      setProgressLabel(null);
    }
  };

  if (!isOpen) return null;

  const primaryLabel = step === 'remap' ? 'Save' : orphans.length > 0 ? 'Next' : 'Save';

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
        saveLabel={primaryLabel}
        onSave={() => void handlePrimary()}
        saving={saving}
        saveEnabled={
          !readOnly &&
          (step === 'remap' ? allOrphansMapped(orphans, statusRemaps) : canSaveEdit && !loading)
        }
        showBack={step === 'remap'}
        onBack={() => setStep('edit')}
      >
        {loading ? (
          <div style={{ padding: 24, color: '#667085' }}>Loading…</div>
        ) : step === 'remap' ? (
          <FlowStatusRemapStep orphans={orphans} value={statusRemaps} onChange={setStatusRemaps} />
        ) : (
          <div style={columnsStyle}>
            <div style={leftColStyle}>
              <label style={labelStyle}>Activity Type Scheme</label>
              <SearchableSingleSelect
                options={typeSchemeOptions}
                value={selectedTypeSchemeId}
                onChange={(id) => {
                  setSelectedTypeSchemeId(id);
                  setMappings([]);
                }}
                placeholder="Select activity type scheme…"
                searchPlaceholder="Search type schemes…"
              />
              <p style={{ margin: '12px 0 0', fontSize: 12, color: '#667085', lineHeight: 1.5 }}>
                Types from the selected scheme appear in the mapping table.
              </p>
            </div>
            <div style={rightColStyle}>
              {activityTypes.length > 0 ? (
                <FlowMappingTable
                  activityTypes={activityTypes}
                  flows={flows}
                  mappings={mappings}
                  onUpdateMapping={updateMapping}
                  onPreviewFlow={(flowId) => void previewFlow(flowId)}
                  compact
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

      {progressLabel ? (
        <div style={progressOverlayStyle}>
          <div style={progressCardStyle}>
            <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
            <div style={{ fontSize: 14, fontWeight: 500, color: '#111827' }}>{progressLabel}</div>
          </div>
        </div>
      ) : null}

      {flowPreview ? (
        <WorkflowModal
          flowId={flowPreview.flowId}
          currentStatus={{ id: '', name: '—', color: 'gray' }}
          flowNodes={flowPreview.nodes}
          flowTransitions={flowPreview.transitions}
          flowName={flowPreview.flowName}
          flowVersion={flowPreview.flowVersion}
          flowStatus="PUBLISHED"
          onClose={() => setFlowPreview(null)}
        />
      ) : null}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </>
  );
}

const columnsStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'minmax(240px, 33%) minmax(0, 67%)',
  gap: 20,
  flex: 1,
  minHeight: 0,
  height: '100%',
};

const leftColStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  paddingRight: 8,
};

const rightColStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  overflow: 'hidden',
};

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: '#344054',
  marginBottom: 8,
};

const emptyPanelStyle: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px dashed #EAECF0',
  borderRadius: 8,
  color: '#667085',
  fontSize: 14,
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
