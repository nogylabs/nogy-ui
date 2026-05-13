export default function ManageApps() {
  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 12 }}>Manage Apps</h2>
      <p style={{ fontSize: 14, color: '#667085', marginBottom: 20 }}>
        Apps extend NoGira with integrations and marketplace capabilities. Configure installed apps, permissions, and
        workspace-level app defaults from this area once the apps surface is available.
      </p>
      <div style={placeholderStyle}>
        <p style={{ fontSize: 16, fontWeight: 500, color: '#667085' }}>Coming soon</p>
        <p style={{ fontSize: 14, color: '#98A2B3' }}>
          This feature will allow you to browse, install, and manage apps for your organization.
        </p>
      </div>
    </div>
  );
}

const placeholderStyle: React.CSSProperties = {
  border: '1px dashed #EAECF0',
  borderRadius: 12,
  padding: 48,
  textAlign: 'center',
  background: '#FAFBFC',
};
