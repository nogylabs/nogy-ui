import { Maximize2 } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import { flowSelectOption } from '../../../shared/lib/shared-usage-select-options';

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

type FlowMapping = {
  activityTypeId: string;
  flowId: string;
};

type FlowMappingTableProps = {
  activityTypes: ActivityType[];
  flows: ActivityFlow[];
  mappings: FlowMapping[];
  onUpdateMapping: (activityTypeId: string, flowId: string) => void;
  onPreviewFlow: (flowId: string) => void;
  compact?: boolean;
};

const renderIcon = (iconName: string, size: number = 16) => {
  if (!iconName) return null;
  const IconComponent = (LucideIcons as any)[iconName];
  if (IconComponent) return <IconComponent size={size} />;
  return <span>{iconName}</span>;
};

export default function FlowMappingTable({
  activityTypes,
  flows,
  mappings,
  onUpdateMapping,
  onPreviewFlow,
  compact = false,
}: FlowMappingTableProps) {
  return (
    <div style={{ ...mappingsContainerStyle, ...(compact ? { marginBottom: 0 } : null) }}>
      {!compact ? (
        <>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            Map Activity Types to Flows
          </h3>
          <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
            All types must be mapped to a published flow
          </p>
        </>
      ) : null}

      <div style={tableContainerStyle}>
        <table style={tableStyle}>
          <thead>
            <tr style={theadRowStyle}>
              <th style={thStyle}>Activity Type</th>
              <th style={thStyle}>Flow (Published)</th>
              <th style={{ ...thStyle, width: 80, textAlign: 'center' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {activityTypes.map((type) => {
              const mapping = mappings.find((m) => m.activityTypeId === type.id);
              const selectedFlow = mapping ? flows.find((f) => f.id === mapping.flowId) : null;

              return (
                <tr key={type.id} style={tbodyRowStyle}>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 24,
                          height: 24,
                          borderRadius: 4,
                          background: type.color || '#6C8EBF',
                          color: '#fff',
                          fontSize: 12,
                        }}
                      >
                        {renderIcon(type.icon)}
                      </span>
                      <span style={{ fontWeight: 500 }}>{type.name}</span>
                    </div>
                  </td>
                  <td style={tdStyle}>
                    <SearchableSingleSelect
                      options={flows.map((flow) => flowSelectOption(flow))}
                      value={mapping?.flowId || null}
                      onChange={(id) => onUpdateMapping(type.id, id || '')}
                      placeholder="Select flow…"
                      searchPlaceholder="Search flows…"
                      allowClear={false}
                    />
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    {selectedFlow && (
                      <button
                        type="button"
                        onClick={() => onPreviewFlow(selectedFlow.id)}
                        style={iconBtnStyle}
                        title="View workflow"
                      >
                        <Maximize2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div
        style={{
          marginTop: 12,
          padding: 12,
          background: '#F9FAFB',
          borderRadius: 6,
          fontSize: 13,
          color: '#667085',
        }}
      >
        {mappings.length} of {activityTypes.length} types mapped
      </div>
    </div>
  );
}

const mappingsContainerStyle: React.CSSProperties = { marginBottom: 32, minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column' };
const tableContainerStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  overflow: 'auto',
  flex: 1,
  minHeight: 0,
};
const tableStyle: React.CSSProperties = { width: '100%', borderCollapse: 'collapse' };
const theadRowStyle: React.CSSProperties = { background: '#F9FAFB', borderBottom: '1px solid #EAECF0' };
const thStyle: React.CSSProperties = {
  padding: '12px 16px',
  textAlign: 'left',
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
};
const tbodyRowStyle: React.CSSProperties = { borderBottom: '1px solid #EAECF0' };
const tdStyle: React.CSSProperties = { padding: '16px', fontSize: 14, color: '#344054' };
const selectStyle: React.CSSProperties = {
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 14,
  outline: 'none',
  background: 'var(--ng-surface-panel, #fff)',
  width: '100%',
};
const iconBtnStyle: React.CSSProperties = {
  background: 'none',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  padding: 8,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  color: '#667085',
};
