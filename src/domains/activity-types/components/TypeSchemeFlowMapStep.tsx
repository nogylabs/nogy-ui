import { useState } from 'react';
import FlowMappingTable from '../../activity-flows/components/FlowMappingTable';
import WorkflowModal from '../../activity-flows/components/WorkflowModal';
import { showNotice } from '../../../shared/components/notice';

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
  isDraft?: boolean;
  updatedAt?: string;
  latestPublishedVersionNumber?: number;
  usageCount?: number;
  _count?: { assignments?: number };
};

type FlowMapping = {
  activityTypeId: string;
  flowId: string;
};

type Props = {
  activityTypes: ActivityType[];
  flows: ActivityFlow[];
  mappings: FlowMapping[];
  onChange: (mappings: FlowMapping[]) => void;
};

export function allFlowsMapped(types: ActivityType[], mappings: FlowMapping[]): boolean {
  if (types.length === 0) return false;
  return types.every((t) => mappings.some((m) => m.activityTypeId === t.id && m.flowId));
}

export default function TypeSchemeFlowMapStep({ activityTypes, flows, mappings, onChange }: Props) {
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>
      <div>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#111827' }}>
          Map new types to activity flows
        </h3>
        <p style={{ margin: '6px 0 0', fontSize: 13, color: '#667085', lineHeight: 1.5 }}>
          Choose a published flow for each newly added activity type before continuing to screen mapping.
        </p>
      </div>
      <FlowMappingTable
        activityTypes={activityTypes}
        flows={flows.map((f) => ({
          ...f,
          isDraft: f.isDraft ?? false,
          updatedAt: f.updatedAt ?? '',
        }))}
        mappings={mappings}
        onUpdateMapping={(activityTypeId, flowId) => {
          const rest = mappings.filter((m) => m.activityTypeId !== activityTypeId);
          onChange(flowId ? [...rest, { activityTypeId, flowId }] : rest);
        }}
        onPreviewFlow={(flowId) => void previewFlow(flowId)}
        compact
      />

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
    </div>
  );
}
