import type { ActivityType } from '../hooks/useActivityForm';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';
import WorkspaceSelector, {
  type WorkspaceSelectorOption,
} from '../../../shared/components/WorkspaceSelector';

type ActivityTypeSelectorProps = {
  workspaces: any[];
  selectedWorkspaceId: string;
  onWorkspaceChange: (id: string) => void;
  activityTypes: ActivityType[];
  selectedTypeId: string;
  onTypeChange: (id: string) => void;
};

function toWorkspaceOptions(workspaces: any[]): WorkspaceSelectorOption[] {
  return (Array.isArray(workspaces) ? workspaces : []).map((w) => ({
    id: String(w.id),
    name: String(w.name || w.slug || w.id),
    slug: String(w.slug || ''),
    type: String(w.type || 'CUSTOM'),
  }));
}

export default function ActivityTypeSelector({
  workspaces,
  selectedWorkspaceId,
  onWorkspaceChange,
  activityTypes,
  selectedTypeId,
  onTypeChange,
}: ActivityTypeSelectorProps) {
  const workspaceOptions = toWorkspaceOptions(workspaces);

  return (
    <>
      {/* Shared WorkspaceSelector — same control as home/search */}
      <div style={fieldStyle}>
        <label style={labelStyle}>
          Workspace <span style={{ color: '#B42318' }}>*</span>
        </label>
        <WorkspaceSelector
          workspaces={workspaceOptions}
          value={selectedWorkspaceId || null}
          onChange={(id) => onWorkspaceChange(id || '')}
          placeholder="Select workspace…"
          allowClear={false}
          maxResults={50}
        />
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
