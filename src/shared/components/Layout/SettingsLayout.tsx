import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Gauge, Users, Package, Grid2x2, ListTree, Menu, Workflow, Table2, Monitor, Bell, HeartPulse, Replace, Shield, UserPlus, Briefcase, Mail, Mails, SlidersHorizontal, Trophy, ArrowLeft, ClipboardList, CalendarClock } from 'lucide-react';
import { useState } from 'react';
import Topbar from './Topbar';
import { InstanceBrand } from '../LogoDisplay';
import MobileAppBar from './MobileAppBar';
import useMediaQuery from '../../hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../lib/viewportBreakpoints';

/** Full-bleed editors (canvas / builders) — no SettingsLayout main padding. */
function isSettingsFullBleedPath(pathname: string): boolean {
  return /^\/settings\/activity-flows\/[^/]+$/.test(pathname);
}

export default function SettingsLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const fullBleed = isSettingsFullBleedPath(location.pathname);

  const linkStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 12px',
    margin: '0 8px',
    borderRadius: 6,
    fontSize: 13,
    color: isActive
      ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
      : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
    background: isActive ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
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
    color: isActive
      ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
      : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
    background: isActive ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
    borderRadius: 6,
    textDecoration: 'none',
    transition: 'all 0.2s',
  });

  return (
    <div style={{ display: 'flex', height: '100dvh', minWidth: 0, overflow: 'hidden' }}>
      {/* Settings Sidebar */}
      {!isMobileShell ? (
      <aside className="ng-shell-aside" style={{ ...sidebarStyle, width: collapsed ? 64 : 260, minHeight: 0 }}>
        {/* Header with collapse button and branding */}
        <div style={{ padding: 12, borderBottom: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setCollapsed(!collapsed)}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 4,
            }}
          >
            <Menu size={20} color="var(--ng-shell-fg, var(--ng-fg, #111827))" />
          </button>
          {!collapsed && (
            <NavLink
              to="/home/workspaces"
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, padding: 0, fontSize: 14, textDecoration: 'none', color: 'var(--ng-shell-fg, var(--ng-fg, #111827))' }}
            >
              <InstanceBrand size={24} />
            </NavLink>
          )}
        </div>
          {/* Global Settings Section */}
          <div style={sectionStyle}>
            {!collapsed && (
              <NavLink
                to="/settings/global"
                style={({ isActive }) => ({
                  ...sectionTitleLinkStyle,
                  color: isActive
                    ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, #111827))'
                    : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
                  background: isActive ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
                })}
                title="Global Settings hub"
              >
                Global Settings
              </NavLink>
            )}
            {collapsed ? (
              <NavLink to="/settings/global" style={({ isActive }) => iconOnlyStyle(isActive)} title="Global Settings">
                <Gauge size={18} />
              </NavLink>
            ) : null}
            <NavLink to="/settings/system" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="System settings">
              <Gauge size={18} />
              {!collapsed && <span>System settings</span>}
            </NavLink>
            <NavLink to="/settings/working-calendar" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Working Calendar">
              <CalendarClock size={18} />
              {!collapsed && <span>Working Calendar</span>}
            </NavLink>
            <NavLink end to="/settings/notifications" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Notifications & email">
              <Bell size={18} />
              {!collapsed && <span>Notifications &amp; email</span>}
            </NavLink>
            <NavLink to="/settings/help-centre" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Help Centre">
              <Grid2x2 size={18} />{!collapsed && <span>Help Centre</span>}
            </NavLink>
            <NavLink to="/settings/worker-health" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Worker health">
              <HeartPulse size={18} />
              {!collapsed && <span>Worker health</span>}
            </NavLink>
            <NavLink to="/settings/users" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Manage Users">
              <Users size={18} />
              {!collapsed && <span>Manage Users</span>}
            </NavLink>
            <NavLink to="/settings/forms" style={({ isActive }) => collapsed ? iconOnlyStyle(isActive) : linkStyle(isActive)} title="Forms">
              <ClipboardList size={18} />
              {!collapsed && <span>Forms</span>}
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
            {!collapsed && (
              <NavLink
                to="/settings/workspace-settings"
                style={({ isActive }) => ({
                  ...sectionTitleLinkStyle,
                  color: isActive
                    ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, #111827))'
                    : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
                  background: isActive ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
                })}
                title="Workspace Settings hub"
              >
                Workspaces Settings
              </NavLink>
            )}
            {collapsed ? (
              <NavLink
                to="/settings/workspace-settings"
                style={({ isActive }) => iconOnlyStyle(isActive)}
                title="Workspace Settings"
              >
                <Briefcase size={18} />
              </NavLink>
            ) : null}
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
      ) : null}

      {/* Right Side: Topbar + Main Content */}
      <div style={{ display: 'grid', gridTemplateRows: isMobileShell ? 'auto minmax(0, 1fr)' : '56px minmax(0, 1fr)', flex: 1, minWidth: 0, overflow: 'hidden' }}>
        {isMobileShell ? (
          <MobileAppBar
            title="Settings"
            onMenu={() => navigate('/home')}
            menuLabel="Back to Home"
            leadingIcon={<ArrowLeft size={22} />}
          />
        ) : (
          <Topbar sidebarCollapsed={collapsed} />
        )}
        
        <main
          style={{
            ...mainStyle,
            padding: fullBleed ? 0 : isMobileShell ? 12 : 24,
            overflow: fullBleed ? 'hidden' : mainStyle.overflow,
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const sidebarStyle: React.CSSProperties = {
  borderRight: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
  overflowX: 'hidden',
  overflowY: 'auto',
  background: 'var(--ng-shell-sidebar, var(--ng-surface-chrome, #fff))',
  color: 'var(--ng-shell-fg, var(--ng-fg, #111827))',
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

const sectionTitleLinkStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.5px',
  padding: '8px 12px',
  margin: '0 8px 4px',
  borderRadius: 6,
  textDecoration: 'none',
};

const mainStyle: React.CSSProperties = {
  minWidth: 0,
  overflow: 'auto',
  // Content pane uses shell bg / surface canvas — never --ng-shell-sidebar (NG-756-PX)
  background: 'var(--ng-shell-bg, var(--ng-surface-canvas, #f6f7f9))',
  color: 'var(--ng-fg, #111827)',
};

const separatorStyle: React.CSSProperties = {
  height: 1,
  background: 'var(--ng-shell-border, var(--ng-border, #EAECF0))',
  margin: '12px 12px',
};

