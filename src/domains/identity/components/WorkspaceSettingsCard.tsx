import { Link } from 'react-router-dom';
import SearchReindexSection from './SearchReindexSection';
import {
  cardBodyStyle,
  cardHeaderStyle,
  cardShellStyle,
  cardSubtitleStyle,
  cardTitleStyle,
} from './settings/settingsCardStyles';
import SettingsToggleRow from '../../../shared/components/settings/SettingsToggleRow';

type WorkspaceSettingsCardProps = {
  userDevWorkspaceCreateEnabled: boolean;
  isReadOnly: boolean;
  showSearchReindex: boolean;
  onToggleUserDevWorkspaceCreate: (enabled: boolean) => void;
};

const columnLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.02em',
  marginBottom: 8,
};

const columnStyle: React.CSSProperties = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 20,
};

export default function WorkspaceSettingsCard({
  userDevWorkspaceCreateEnabled,
  isReadOnly,
  showSearchReindex,
  onToggleUserDevWorkspaceCreate,
}: WorkspaceSettingsCardProps) {
  return (
    <div style={cardShellStyle}>
      <div style={cardHeaderStyle}>
        <div style={cardTitleStyle}>Workspace settings</div>
        <div style={cardSubtitleStyle}>
          Development workspace creation, search indexing, and default workspace notification rules.
        </div>
      </div>
      <div style={cardBodyStyle}>
        <div style={gridStyle}>
          <div style={columnStyle}>
            <div style={columnLabelStyle}>Development workspaces</div>
            <SettingsToggleRow
              title="Allow logged-in users to create Development workspaces"
              description="When enabled, users see Create Workspace on Home for Development workspaces only. Administrators can always create all workspace types."
              enabled={userDevWorkspaceCreateEnabled}
              isReadOnly={isReadOnly}
              onToggle={onToggleUserDevWorkspaceCreate}
            />
          </div>

          <div style={columnStyle}>
            <div style={columnLabelStyle}>Index workspaces</div>
            <SearchReindexSection embedded disabled={!showSearchReindex || isReadOnly} />
            {!showSearchReindex ? (
              <p style={{ fontSize: 12, color: '#98A2B3', marginTop: 4 }}>Available to system administrators.</p>
            ) : null}
          </div>

          <div style={columnStyle}>
            <div style={columnLabelStyle}>Workspace notifications</div>
            <p style={{ fontSize: 13, color: '#667085', marginBottom: 12, lineHeight: 1.45, marginTop: 0 }}>
              Configure default notification recipients applied to new workspaces.
            </p>
            <Link to="/settings/notifications/default" style={{ fontSize: 14, fontWeight: 600, color: '#175CD3' }}>
              Default workspace notifications →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
