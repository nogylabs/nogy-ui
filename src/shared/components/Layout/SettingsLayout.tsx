import { Outlet, NavLink } from 'react-router-dom';
import { Gauge, Users, Package, Grid2x2, ListTree, FolderTree, Menu, Workflow, Table2, Monitor, Bell, Replace, Shield, UserPlus, Briefcase, Mail, Mails, SlidersHorizontal, Trophy } from 'lucide-react';
import { useState } from 'react';
import Topbar from './Topbar';

export default function SettingsLayout() {
  const [collapsed, setCollapsed] = useState(false);

  const linkStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 12px',
    margin: '0 8px',
    borderRadius: 6,
    fontSize: 13,
    color: isActive ? '#111827' : '#667085',
    background: isActive ? '#F2F4F7' : 'transparent',
    textDecoration: 'none',
    fontWeight: isActive ? 500 : 400,
    transition: 'all 0.2s',
  });

  const iconOnlyStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '12px',
    margin: '0 8px',
    fontSize: 14,
    color: isActive ? '#111827' : '#667085',
    background: isActive ? '#F2F4F7' : 'transparent',
    borderRadius: 6,
    textDecoration: 'none',
    transition: 'all 0.2s',
  });

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      {/* Settings Sidebar */}
      <aside style={{ ...sidebarStyle, width: collapsed ? 64 : 260 }}>
        {/* Header with collapse button and branding */}
        <div style={{ padding: 12, borderBottom: '1px solid #EAECF0', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setCollapsed(!collapsed)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            <Menu size={20} />
          </button>
          {!collapsed && (
            <NavLink
              to="/home/workspaces"
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, padding: 0, fontSize: 14, textDecoration: 'none', color: '#111827' }}
            >
              NoGira
            </NavLink>
          )}
        </div>
          {/* Global Settings Section */}
          <div style={sectionStyle}>
            {!collapsed && <div style={sectionTitleStyle}>Global Settings</div>}
            <NavLink to="/settings/system" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="System settings">
              <Gauge size={18} />
              {!collapsed && <span>System settings</span>}
            </NavLink>
            <NavLink end to="/settings/notifications" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Notifications & email">
              <Bell size={18} />
              {!collapsed && <span>Notifications &amp; email</span>}
            </NavLink>
            <NavLink to="/settings/users" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Manage Users">
              <Users size={18} />
              {!collapsed && <span>Manage Users</span>}
            </NavLink>
            <NavLink to="/settings/challenges" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Challenges">
              <Trophy size={18} />
              {!collapsed && <span>Challenges</span>}
            </NavLink>
            <NavLink to="/settings/access-requests" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Access Requests">
              <UserPlus size={18} />
              {!collapsed && <span>Access Requests</span>}
            </NavLink>
            <NavLink to="/settings/apps" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Manage apps">
              <Package size={18} />
              {!collapsed && <span>Manage apps</span>}
            </NavLink>
          </div>

          {/* Workspaces Settings Section */}
          <div style={sectionStyle}>
            {!collapsed && <div style={sectionTitleStyle}>Workspaces Settings</div>}
            <NavLink to="/settings/workspaces" style={({ isActive }) => (collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive))} title="Manage workspaces">
              <Briefcase size={18} />
              {!collapsed && <span>Manage workspaces</span>}
            </NavLink>
            <NavLink to="/settings/activity-types" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity types">
              <Grid2x2 size={18} />
              {!collapsed && <span>Activity types</span>}
            </NavLink>
            <NavLink to="/settings/activity-schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity type schemes">
              <ListTree size={18} />
              {!collapsed && <span>Activity type schemes</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/activity-flows" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Flows">
              <Replace size={18} />
              {!collapsed && <span>Activity Flows</span>}
            </NavLink>
            <NavLink to="/settings/activity-flow-schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Flow Schemes">
              <ListTree size={18} />
              {!collapsed && <span>Activity Flow Schemes</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/activity-fields" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Fields">
              <Table2 size={18} />
              {!collapsed && <span>Activity Fields</span>}
            </NavLink>
            <NavLink to="/settings/activity-field-schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Field Schemes">
              <ListTree size={18} />
              {!collapsed && <span>Activity Field Schemes</span>}
            </NavLink>
            <NavLink to="/settings/activity-fields/default" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Default activity fields (Priority)">
              <SlidersHorizontal size={18} />
              {!collapsed && <span>Default field settings</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/activity-screens" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Screens">
              <Monitor size={18} />
              {!collapsed && <span>Activity Screens</span>}
            </NavLink>
            <NavLink to="/settings/activity-screen-schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Screen Schemes">
              <ListTree size={18} />
              {!collapsed && <span>Activity Screen Schemes</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/notifications/default" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Default workspace notification matrix">
              <Mail size={18} />
              {!collapsed && <span>Notification defaults</span>}
            </NavLink>
            <NavLink to="/settings/notifications/templates" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Notification templates (placeholder)">
              <Mails size={18} />
              {!collapsed && <span>Notification templates</span>}
            </NavLink>
            <NavLink to="/settings/notifications/schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Notification schemes (placeholder)">
              <ListTree size={18} />
              {!collapsed && <span>Notification schemes</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/activity-statuses" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Activity Statuses">
              <Workflow size={18} />
              {!collapsed && <span>Activity Statuses</span>}
            </NavLink>
            
            {!collapsed && <div style={separatorStyle} />}
            
            <NavLink to="/settings/permission-schemes" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Permission Schemes">
              <Shield size={18} />
              {!collapsed && <span>Permission Schemes</span>}
            </NavLink>
          </div>
      </aside>

      {/* Right Side: Topbar + Main Content */}
      <div style={{ display: 'grid', gridTemplateRows: '56px 1fr', flex: 1, overflow: 'hidden' }}>
        <Topbar sidebarCollapsed={collapsed} />
        
        <main style={mainStyle}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const sidebarStyle: React.CSSProperties = {
  borderRight: '1px solid #EAECF0',
  overflow: 'auto',
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  padding: '8px 12px',
};

const mainStyle: React.CSSProperties = {
  overflowY: 'auto',
  padding: 24,
  background: '#fff',
};

const separatorStyle: React.CSSProperties = {
  height: 1,
  background: '#EAECF0',
  margin: '12px 12px',
};

