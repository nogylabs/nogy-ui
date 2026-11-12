import type { ActivityType } from '../hooks/useActivityForm';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';

type ActivityTypeSelectorProps = {
  workspaces: any[];
  selectedWorkspaceId: string;
  onWorkspaceChange: (id: string) => void;
  activityTypes: ActivityType[];
  selectedTypeId: string;
  onTypeChange: (id: string) => void;
};

export default function ActivityTypeSelector({
  workspaces,
  selectedWorkspaceId,
  onWorkspaceChange,
  activityTypes,
  selectedTypeId,
  onTypeChange,
}: ActivityTypeSelectorProps) {
  return (
    <>
      {/* Workspace Selector */}
      <div style={fieldStyle}>
        <label style={labelStyle}>
          Workspace <span style={{ color: '#B42318' }}>*</span>
        </label>
        <select
          value={selectedWorkspaceId}
          onChange={(e) => onWorkspaceChange(e.target.value)}
          style={selectStyle}
        >
          <option value="">Select Workspace</option>
          {workspaces.map(ws => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </select>
      </div>

      {/* Activity Type Selector */}
      {selectedWorkspaceId && (
        <div style={fieldStyle}>
          <label style={labelStyle}>
            Activity Type <span style={{ color: '#B42318' }}>*</span>
          </label>
          <ActivityTypeTagSelector
            types={activityTypes.map((t) => ({
              key: t.key,
              name: t.name,
              icon: t.icon,
              color: t.color,
            }))}
            value={activityTypes.find((t) => t.id === selectedTypeId)?.key ?? null}
            onChange={(key) => {
              if (!key) {
                onTypeChange('');
                return;
              }
              const match = activityTypes.find((t) => t.key === key);
              onTypeChange(match?.id ?? '');
            }}
            placeholder="Select Type"
            allowClear={false}
            multiple={false}
          />
        </div>
      )}
    </>
  );
}

const fieldStyle: React.CSSProperties = { marginBottom: 16 };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' };
