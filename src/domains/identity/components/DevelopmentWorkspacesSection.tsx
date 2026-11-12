import { ToggleLeft, ToggleRight } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';

type DevelopmentWorkspacesSectionProps = {
  enabled: boolean;
  isReadOnly: boolean;
  onToggle: (enabled: boolean) => void;
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 32,
  padding: 20,
  border: '1px solid #EAECF0',
  borderRadius: 12,
  background: 'var(--ng-surface-panel, #fff)',
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  marginBottom: 16,
  color: '#344054',
};

const toggleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  flexWrap: 'wrap',
};

export default function DevelopmentWorkspacesSection({
  enabled,
  isReadOnly,
  onToggle,
}: DevelopmentWorkspacesSectionProps) {
  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>Development workspaces</h3>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 24 }}>
        Control whether normal users can create Development workspaces from Home. Administrators can always create all
        workspace types.
      </p>

      <div style={toggleRowStyle}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>
            Allow logged-in users to create Development workspaces
          </div>
          <div style={{ fontSize: 12, color: '#667085', marginTop: 4 }}>
            When enabled, users see Create Workspace on Home and may create Development workspaces only. When disabled,
            only administrators can create workspaces.
          </div>
        </div>
        {isReadOnly ? (
          <span style={{ fontSize: 13, color: '#667085' }}>{enabled ? 'Enabled' : 'Disabled'}</span>
        ) : (
          <ActionIconButton
            icon={enabled ? ToggleRight : ToggleLeft}
            onClick={() => onToggle(!enabled)}
            title={enabled ? 'Disable user workspace creation' : 'Enable user workspace creation'}
            color={enabled ? '#10B981' : '#98A2B3'}
            size={28}
          />
        )}
      </div>
    </div>
  );
}
