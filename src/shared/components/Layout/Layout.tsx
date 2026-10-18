import { Outlet, NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { Home, LayoutDashboard, Settings as SettingsIcon, ChevronDown, LogOut, User, Star, Filter, Search, Menu, ListTodo, CopyPlus, Briefcase, ClipboardList, LineChart, ChartGantt, PanelsTopLeft, Circle, LoaderCircle, OctagonAlert, Clock3, CircleCheckBig } from 'lucide-react';
import Topbar from './Topbar';
import MobileAppBar from './MobileAppBar';
import MobileNavigationDrawer from './MobileNavigationDrawer';
import MobilePageChrome from './MobilePageChrome';
import ChatWidget from '../chat/ChatWidget';
import CreateBoardModal from '../../../domains/boards/shared/components/CreateBoardModal';
import { getBoardIconComponent } from '../../../domains/boards/shared/boardTypeCatalog';
import NogiraBrandMark from '../NogiraBrandMark';
import FirstSessionOnboardingModal from '../../../domains/onboarding/components/FirstSessionOnboardingModal';
import WorkspaceSelector from '../WorkspaceSelector';
import useMediaQuery from '../../hooks/useMediaQuery';
import { getCurrentUser, IDENTITY_USER_UPDATED_EVENT, logout } from '../../lib/auth';
import { workspaceBoardPath } from '../../lib/kanbanBoardViewerQuery';
import { STATUS_CATEGORY_BAR_FILL, STATUS_CATEGORY_META, type OperationalStatusCategory } from '../../lib/statusCategory';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../lib/viewportBreakpoints';

const SELECTED_WS_KEY = 'nogira.selectedWorkspaceId';

type Workspace = {
  id: string;
  name: string;
  slug: string;
  type: string;
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
};

type Board = {
  id: string;
  name: string;
  type: string;
  workspaceId: string;
  defaultAssigneeFilterCurrentUser?: boolean;
};

type WorkspaceCapabilities = {
  lifecycleStatus?: 'ACTIVE' | 'ARCHIVED';
  canAccessWorkspaceSettings: boolean;
  canConfigureWorkspace: boolean;
  canManageBoards: boolean;
};

const MOBILE_CATEGORIES: Array<{
  key: OperationalStatusCategory;
  icon: typeof Circle;
}> = [
  { key: 'TODO', icon: Circle },
  { key: 'IN_PROGRESS', icon: LoaderCircle },
  { key: 'BLOCKED', icon: OctagonAlert },
  { key: 'WAITING', icon: Clock3 },
  { key: 'DONE', icon: CircleCheckBig },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={sectionTitleStyle}>{title}</div>
      <div>{children}</div>
    </div>
  );
}

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id?: string; workspaceId?: string }>();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [workspaceExpanded, setWorkspaceExpanded] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showCreateBoardModal, setShowCreateBoardModal] = useState(false);
  const [boards, setBoards] = useState<Board[]>([]);
  const [onboardingFirstRunOpen, setOnboardingFirstRunOpen] = useState(false);
  const [onboardingRepeatOpen, setOnboardingRepeatOpen] = useState(false);
  /** `undefined` = not loaded yet for current workspace */
  const [workspaceCaps, setWorkspaceCaps] = useState<WorkspaceCapabilities | undefined>(undefined);
  /** When current URL workspace is not in discovery list (e.g. ARCHIVED), hydrate label + lifecycle for sidebar (NG-091 Critical 11). */
  const [routeWorkspaceDetail, setRouteWorkspaceDetail] = useState<Workspace | null>(null);
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);

  useEffect(() => {
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch(`${base}/api/workspaces`, { credentials: 'include', headers })
      .then((r) => r.json())
      .then((data) => setWorkspaces(data || []))
      .catch(() => setWorkspaces([]));
  }, []);

  useEffect(() => {
    const sync = () => {
      const u = getCurrentUser();
      if (!u) {
        setOnboardingFirstRunOpen(false);
        return;
      }
      setOnboardingFirstRunOpen(u.onboardingFirstRunCompleted !== true);
    };
    sync();
    window.addEventListener(IDENTITY_USER_UPDATED_EVENT, sync);
    return () => window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (selectedWorkspaceId) {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
      const token = localStorage.getItem('token');
      fetch(`${base}/api/workspaces/${selectedWorkspaceId}/boards`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((data) => setBoards(data || []))
        .catch(() => setBoards([]));
    }
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (!selectedWorkspaceId) {
      setWorkspaceCaps(undefined);
      return;
    }
    setWorkspaceCaps(undefined);
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    fetch(`${base}/api/workspaces/${selectedWorkspaceId}/capabilities`, { credentials: 'include', headers })
      .then(async (r) => {
        if (!r.ok) {
          setWorkspaceCaps({
            canAccessWorkspaceSettings: false,
            canConfigureWorkspace: false,
            canManageBoards: false,
          });
          return;
        }
        setWorkspaceCaps((await r.json()) as WorkspaceCapabilities);
      })
      .catch(() =>
        setWorkspaceCaps({
          canAccessWorkspaceSettings: false,
          canConfigureWorkspace: false,
          canManageBoards: false,
        })
      );
  }, [selectedWorkspaceId]);

  useEffect(() => {
    if (selectedWorkspaceId) {
      try {
        sessionStorage.setItem(SELECTED_WS_KEY, selectedWorkspaceId);
        window.dispatchEvent(new Event('nogira-workspace-changed'));
      } catch {
        /* ignore */
      }
    }
  }, [selectedWorkspaceId]);

  // Sync sidebar workspace from URL when inside /workspaces/:workspaceId/...
  useEffect(() => {
    const routeWorkspaceId = params.workspaceId || params.id || null;
    if (routeWorkspaceId && routeWorkspaceId !== selectedWorkspaceId) {
      setSelectedWorkspaceId(routeWorkspaceId);
    }
  }, [params.workspaceId, params.id, selectedWorkspaceId]);

  /** Home hub routes (/home, /home/...) — no workspace in URL; keep picker empty until user chooses (MVP0). */
  useEffect(() => {
    if (location.pathname.startsWith('/home') && selectedWorkspaceId !== null) {
      setSelectedWorkspaceId(null);
    }
  }, [location.pathname, selectedWorkspaceId]);

  const routeWorkspaceId = params.workspaceId || params.id || null;
  useEffect(() => {
    if (!routeWorkspaceId) {
      setRouteWorkspaceDetail(null);
      return;
    }
    let cancelled = false;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4001';
    const token = localStorage.getItem('token');
    const headers: HeadersInit = { ...(token ? { Authorization: `Bearer ${token}` } : {}) };
    fetch(`${base}/api/workspaces/${routeWorkspaceId}`, { credentials: 'include', headers })
      .then(async (r) => {
        if (!r.ok) return null;
        return (await r.json()) as Workspace;
      })
      .then((data) => {
        if (cancelled || !data?.id) return;
        setRouteWorkspaceDetail({
          id: data.id,
          name: data.name,
          slug: data.slug,
          type: data.type,
          lifecycleStatus: data.lifecycleStatus,
        });
      })
      .catch(() => {
        if (!cancelled) setRouteWorkspaceDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [routeWorkspaceId]);

  const selectedFromList = useMemo(
    () => workspaces.find((w) => w.id === selectedWorkspaceId) || null,
    [workspaces, selectedWorkspaceId]
  );
  const effectiveSelected = useMemo(() => {
    if (selectedFromList) return selectedFromList;
    if (routeWorkspaceDetail && routeWorkspaceDetail.id === selectedWorkspaceId) return routeWorkspaceDetail;
    return null;
  }, [selectedFromList, routeWorkspaceDetail, selectedWorkspaceId]);

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!isMobileShell) setMobileDrawerOpen(false);
  }, [isMobileShell]);

  const handleSelectWorkspace = (workspaceId: string | null) => {
    setSelectedWorkspaceId(workspaceId);
    setMobileDrawerOpen(false);
    if (workspaceId) {
      navigate(`/workspaces/${workspaceId}/activities`);
      return;
    }
    try {
      sessionStorage.removeItem(SELECTED_WS_KEY);
      window.dispatchEvent(new Event('nogira-workspace-changed'));
    } catch {
      /* ignore */
    }
    navigate('/home/search');
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const legacy = params.get('statusCategory');
    if (legacy == null) return;
    params.delete('statusCategory');
    const normalized = legacy.trim().toUpperCase();
    if (
      MOBILE_CATEGORIES.some((category) => category.key === normalized) &&
      !params.get('statusCategories')
    ) {
      params.set('statusCategories', normalized);
      params.delete('statusKeys');
    }
    const query = params.toString();
    navigate({ pathname: location.pathname, search: query ? `?${query}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const activeCategory = (() => {
    const tokens = (new URLSearchParams(location.search).get('statusCategories') || '')
      .split(',')
      .map((value) => value.trim().toUpperCase())
      .filter(Boolean);
    return tokens.length === 1 && MOBILE_CATEGORIES.some((category) => category.key === tokens[0]) ? tokens[0] : 'ALL';
  })();

  const navigateToActivityCategory = (category: OperationalStatusCategory | 'ALL') => {
    const path = effectiveSelected
      ? `/workspaces/${effectiveSelected.id}/activities`
      : '/home/search';
    const nextParams = location.pathname === path
      ? new URLSearchParams(location.search)
      : new URLSearchParams();
    nextParams.delete('cursor');
    nextParams.delete('statusKeys');
    nextParams.delete('statusCategory');
    if (category === 'ALL') nextParams.delete('statusCategories');
    else nextParams.set('statusCategories', category);
    const query = nextParams.toString();
    navigate(query ? `${path}?${query}` : path);
    setMobileDrawerOpen(false);
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: isMobileShell ? 'minmax(0, 1fr)' : sidebarCollapsed ? '64px minmax(0, 1fr)' : '256px minmax(0, 1fr)',
        height: '100dvh',
        minWidth: 0,
        transition: isMobileShell ? undefined : 'grid-template-columns 0.2s',
        background: '#fff',
      }}
    >
      {!isMobileShell ? (
      <aside style={{ borderRight: '1px solid #EAECF0', overflow: 'auto', background: '#fff' }}>
        <div style={sidebarHeaderStyle}>
          {!sidebarCollapsed && (
            <button 
              type="button"
              onClick={() => navigate('/home')}
              style={brandButtonStyle}
            >
              <NogiraBrandMark size={24} borderRadius={6} />
              <span>NoGira</span>
            </button>
          )}
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={sidebarToggleStyle}>
            <Menu size={20} />
          </button>
        </div>

        {!sidebarCollapsed && (
          <>
            <Section title="Home">
              <NavLink to="/home" end style={({ isActive }) => linkStyle(isActive)}><Home size={16} /> Home</NavLink>
              <NavLink to="/home/my-work" style={({ isActive }) => linkStyle(isActive)}><ClipboardList size={16} /> My work</NavLink>
              <NavLink to="/home/search" style={({ isActive }) => linkStyle(isActive)}><Search size={16} /> Search</NavLink>
              <NavLink to="/home/workspaces" style={({ isActive }) => linkStyle(isActive)}><Briefcase size={16} /> Workspaces</NavLink>
              <NavLink to="/home/dashboards" style={({ isActive }) => linkStyle(isActive)}><LayoutDashboard size={16} /> Dashboards</NavLink>
              <NavLink to="/home/favorites" style={({ isActive }) => linkStyle(isActive)}><Star size={16} /> Favorites</NavLink>
              <NavLink to="/home/filters" style={({ isActive }) => linkStyle(isActive)}><Filter size={16} /> Filters</NavLink>
              <NavLink to="/home/boards" style={({ isActive }) => linkStyle(isActive)}><PanelsTopLeft size={16} /> Boards</NavLink>
            </Section>

            <Section title="Workspaces">
              <div style={{ padding: '0 8px 8px' }}>
                <WorkspaceSelector
                  workspaces={workspaces}
                  value={effectiveSelected?.id || null}
                  onChange={handleSelectWorkspace}
                  placeholder="Select workspace"
                  allowClear={false}
                  maxResults={50}
                />
              </div>
              {effectiveSelected && (
                <>
                  <button onClick={() => setWorkspaceExpanded(!workspaceExpanded)} style={workspaceHeaderStyle}>
                    <ChevronDown size={14} style={{ transform: workspaceExpanded ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 0.2s', flexShrink: 0 }} />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>{effectiveSelected.name}</span>
                  </button>
                  {workspaceExpanded && (
                    <div style={{ marginLeft: 12 }}>
                      <NavLink to={`/workspaces/${effectiveSelected.id}/activities`} style={({ isActive }) => linkStyle(isActive)}><ListTodo size={16} /> Activities</NavLink>
                      <NavLink to={`/workspaces/${effectiveSelected.id}/insights`} style={({ isActive }) => linkStyle(isActive)}><LineChart size={16} /> Insights</NavLink>
                      <NavLink to={`/workspaces/${effectiveSelected.id}/plan`} style={({ isActive }) => linkStyle(isActive)}><ChartGantt size={16} /> Plan</NavLink>
                      <div role="separator" aria-label="Custom boards" style={{ height: 1, background: '#D0D5DD', margin: '10px 12px 8px' }} />
                      {boards.map((board) => {
                        const IconComponent = getBoardIconComponent(board.type);
                        return (
                          <NavLink
                            key={board.id}
                            to={workspaceBoardPath(
                              effectiveSelected.id,
                              board.id,
                              board.type === 'KANBAN' && board.defaultAssigneeFilterCurrentUser
                            )}
                            style={({ isActive }) => linkStyle(isActive)}
                          >
                            <IconComponent size={16} /> {board.name}
                          </NavLink>
                        );
                      })}
                      {workspaceCaps?.canManageBoards ? (
                        <button
                          type="button"
                          onClick={() => setShowCreateBoardModal(true)}
                          style={{
                            ...linkStyle(false),
                            width: 'calc(100% - 16px)',
                            textAlign: 'left',
                            cursor: 'pointer',
                            border: 'none',
                            outline: 'none',
                            boxShadow: 'none',
                          }}
                        >
                          <CopyPlus size={16} /> Create Board
                        </button>
                      ) : null}
                      {(workspaceCaps?.canManageBoards || workspaceCaps?.canAccessWorkspaceSettings) ? (
                        <div style={{ height: 1, background: '#EAECF0', margin: '8px 12px' }} />
                      ) : null}
                      {workspaceCaps?.canAccessWorkspaceSettings ? (
                        <NavLink to={`/workspaces/${effectiveSelected.id}/settings`} style={({ isActive }) => linkStyle(isActive)}>
                          <SettingsIcon size={16} /> Settings
                        </NavLink>
                      ) : null}
                    </div>
                  )}
                </>
              )}
            </Section>
          </>
        )}
        
        {sidebarCollapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 8px' }}>
            <NavLink to="/home" end style={iconOnlyStyle}><Home size={20} /></NavLink>
            <NavLink to="/home/my-work" style={iconOnlyStyle}><ClipboardList size={20} /></NavLink>
            <NavLink to="/home/search" style={iconOnlyStyle}><Search size={20} /></NavLink>
            <NavLink to="/home/workspaces" style={iconOnlyStyle}><Briefcase size={20} /></NavLink>
            <NavLink to="/home/dashboards" style={iconOnlyStyle}><LayoutDashboard size={20} /></NavLink>
            <NavLink to="/home/favorites" style={iconOnlyStyle}><Star size={20} /></NavLink>
            <NavLink to="/home/filters" style={iconOnlyStyle}><Filter size={20} /></NavLink>
            <NavLink to="/home/boards" style={iconOnlyStyle}><PanelsTopLeft size={20} /></NavLink>
            {effectiveSelected && (
              <>
                <div style={{ height: 1, background: '#EAECF0', margin: '4px 8px' }} />
                <div style={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {boards.map((board) => {
                    const IconComponent = getBoardIconComponent(board.type);
                    return (
                      <NavLink
                        key={board.id}
                        to={workspaceBoardPath(
                          effectiveSelected.id,
                          board.id,
                          board.type === 'KANBAN' && board.defaultAssigneeFilterCurrentUser
                        )}
                        style={iconOnlyStyle}
                        title={board.name}
                      >
                        <IconComponent size={20} />
                      </NavLink>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </aside>
      ) : null}
      <div key="route-content" style={{ display: 'grid', gridTemplateRows: isMobileShell ? 'auto minmax(0, 1fr)' : '56px minmax(0, 1fr)', minWidth: 0, minHeight: 0 }}>
        {isMobileShell ? (
          <MobileAppBar
            title={effectiveSelected?.name || 'All Workspaces'}
            onMenu={() => setMobileDrawerOpen(true)}
            action={
              <button
                type="button"
                aria-label="Manage account"
                onClick={() => navigate('/account')}
                style={mobileAccountButtonStyle}
              >
                <User size={20} />
              </button>
            }
          />
        ) : (
          <Topbar sidebarCollapsed={sidebarCollapsed} onOpenOnboardingTasks={() => setOnboardingRepeatOpen(true)} />
        )}
        <MobilePageChrome
          mobile={isMobileShell}
          banner={
            effectiveSelected?.lifecycleStatus === 'ARCHIVED' &&
            location.pathname.startsWith('/workspaces/') ? (
              <div style={archivedBannerStyle}>
                <strong>Archived workspace.</strong> This workspace is inactive and hidden from discovery. You can still
                browse via this direct link; editing and most actions are blocked until an owner or administrator restores
                it.
              </div>
            ) : null
          }
        >
          <Outlet />
        </MobilePageChrome>
      </div>
      <MobileNavigationDrawer open={isMobileShell && mobileDrawerOpen} onClose={() => setMobileDrawerOpen(false)}>
        <div style={mobileDrawerSectionStyle}>
          <button
            type="button"
            onClick={() => handleSelectWorkspace(null)}
            style={mobileDrawerItemStyle(!effectiveSelected)}
          >
            <Home size={18} />
            <span>All Workspaces</span>
          </button>
          <div style={{ padding: '8px 16px 4px' }}>
            <WorkspaceSelector
              workspaces={workspaces}
              value={effectiveSelected?.id || null}
              onChange={handleSelectWorkspace}
              placeholder="Selected Workspace"
              allowClear
              maxResults={50}
              presentation="sheet"
              sheetTitle="Select workspace"
            />
          </div>
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <div style={mobileDrawerLabelStyle}>Categories</div>
          <button
            type="button"
            onClick={() => navigateToActivityCategory('ALL')}
            style={mobileDrawerItemStyle(activeCategory === 'ALL')}
          >
            <ListTodo size={18} />
            <span>ALL</span>
          </button>
          {MOBILE_CATEGORIES.map(({ key, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => navigateToActivityCategory(key)}
              style={mobileDrawerItemStyle(activeCategory === key)}
            >
              <Icon size={18} color={STATUS_CATEGORY_BAR_FILL[key]} />
              <span>{STATUS_CATEGORY_META[key].label.toUpperCase()}</span>
            </button>
          ))}
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <button type="button" disabled aria-disabled="true" title="Deferred to NG-726-P4" style={mobileDrawerDisabledItemStyle}>
            <Briefcase size={18} />
            <span>Wiki</span>
          </button>
          <button type="button" disabled aria-disabled="true" title="Deferred to NG-726-P4" style={mobileDrawerDisabledItemStyle}>
            <PanelsTopLeft size={18} />
            <span>Whiteboards</span>
          </button>
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <button type="button" onClick={logout} style={mobileDrawerItemStyle(false)}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </MobileNavigationDrawer>
      <FirstSessionOnboardingModal
        mode="firstRun"
        open={onboardingFirstRunOpen}
        onClose={() => setOnboardingFirstRunOpen(false)}
      />
      <FirstSessionOnboardingModal
        mode="repeat"
        open={onboardingRepeatOpen}
        onClose={() => setOnboardingRepeatOpen(false)}
      />
      <ChatWidget />
      {showCreateBoardModal && effectiveSelected && (
        <CreateBoardModal
          workspaceId={effectiveSelected.id}
          workspaceSlug={effectiveSelected.slug}
          onClose={() => setShowCreateBoardModal(false)}
          onSuccess={(boardId) => {
            // Fetch updated boards list
            const base = (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
            const token = localStorage.getItem('token');
            fetch(`${base}/api/workspaces/${effectiveSelected.id}/boards`, {
              headers: { Authorization: `Bearer ${token}` },
            })
              .then(r => r.json())
              .then((data) => setBoards(data || []))
              .catch(() => {});
            
            setShowCreateBoardModal(false);
            navigate(workspaceBoardPath(effectiveSelected.id, boardId, false));
          }}
        />
      )}
    </div>
  );
}

const sidebarHeaderStyle: React.CSSProperties = {
  height: 56,
  padding: '0 12px',
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
};

const brandButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
  padding: 0,
  fontSize: 14,
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  color: '#111827',
};

const sidebarToggleStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 6,
  borderRadius: 6,
  color: '#344054',
  display: 'flex',
  alignItems: 'center',
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 11,
  color: '#667085',
  padding: '12px 12px 8px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: 0.4,
};

function linkStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 10px',
    margin: '0 8px',
    borderRadius: 6,
    fontSize: 13,
    color: '#344054',
    textDecoration: 'none',
    background: active ? '#F2F4F7' : 'transparent',
    fontWeight: active ? 500 : 400,
  };
}

const iconOnlyStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 8,
  margin: '0 8px',
  borderRadius: 6,
  color: '#344054',
  textDecoration: 'none',
};

const workspaceHeaderStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  width: 'calc(100% - 16px)',
  padding: '7px 8px',
  margin: '0 8px 2px',
  borderRadius: 6,
  border: 'none',
  background: 'transparent',
  color: '#344054',
  fontSize: 13,
  cursor: 'pointer',
};

const archivedBannerStyle: React.CSSProperties = {
  padding: '12px 20px',
  background: '#FFFAEB',
  borderBottom: '1px solid #FEC84B',
  color: '#7A2E0E',
  fontSize: 13,
  lineHeight: 1.5,
};

const mobileAccountButtonStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  border: 0,
  borderRadius: 8,
  background: 'transparent',
  color: '#344054',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const mobileDrawerSectionStyle: React.CSSProperties = {
  padding: '4px 8px',
};

const mobileDrawerDividerStyle: React.CSSProperties = {
  height: 1,
  background: '#EAECF0',
  margin: '10px 16px',
};

const mobileDrawerLabelStyle: React.CSSProperties = {
  padding: '8px 12px',
  color: '#667085',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.6,
  textTransform: 'uppercase',
};

function mobileDrawerItemStyle(active: boolean): React.CSSProperties {
  return {
    width: '100%',
    minHeight: 44,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    border: 0,
    borderRadius: 8,
    padding: '10px 12px',
    background: active ? '#F2F4F7' : 'transparent',
    color: '#344054',
    fontSize: 14,
    fontWeight: active ? 700 : 500,
    textAlign: 'left',
    cursor: 'pointer',
  };
}

const mobileDrawerDisabledItemStyle: React.CSSProperties = {
  ...mobileDrawerItemStyle(false),
  color: '#98A2B3',
  cursor: 'not-allowed',
};


