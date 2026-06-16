import { Outlet, NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Home, LayoutDashboard, Settings as SettingsIcon, ChevronDown, LogOut, User, Star, Filter, Search, Menu, FolderCode, FolderGit2, FolderRoot, FolderDot, FolderClock, ListTodo, Folders, CopyPlus, Briefcase, ClipboardList, LineChart, ChartGantt, PanelsTopLeft, BookOpen, Presentation, Archive } from 'lucide-react';
import Topbar from './Topbar';
import WorkspaceCollapsedMenu from './WorkspaceCollapsedMenu';
import ChatWidget from '../chat/ChatWidget';
import CreateBoardModal from '../../../domains/boards/shared/components/CreateBoardModal';
import { getBoardIconComponent } from '../../../domains/boards/shared/boardTypeCatalog';
import NogiraBrandMark from '../NogiraBrandMark';
import FirstSessionOnboardingModal from '../../../domains/onboarding/components/FirstSessionOnboardingModal';
import ChallengePlayOverlay from '../../../domains/challenge/components/ChallengePlayOverlay';
import { getCurrentUser, IDENTITY_USER_UPDATED_EVENT, refreshCurrentUserFromServer } from '../../lib/auth';
import { navigateToOnboardingMissionsBoard, runWizardOffFirstLoginBootstrap } from '../../../domains/onboarding/lib/onboarding-finish-navigation';
import { showToast } from '../toast';
import { workspaceBoardNavPath } from '../../../domains/boards/scrum/lib/scrum-board-url';
import { useScrumBoardActiveSprintMap } from '../../../domains/boards/scrum/hooks/useScrumBoardActiveSprintMap';
import { usePreferences } from '../../lib/usePreferences';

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
  canViewWiki?: boolean;
  canEditWiki?: boolean;
  canManageWiki?: boolean;
  canViewWhiteboard?: boolean;
  canEditWhiteboard?: boolean;
  canManageWhiteboard?: boolean;
  canViewArchive?: boolean;
  archiveCounts?: { activities: number; wikiPages: number; whiteboards: number; total: number };
};

// Helper function to get workspace type icon
const getWorkspaceIcon = (type: string, size = 16) => {
  switch (type) {
    case 'DEVELOPMENT':
      return <FolderCode size={size} />;
    case 'PROGRAM':
      return <FolderGit2 size={size} />;
    case 'PORTFOLIO':
      return <FolderRoot size={size} />;
    case 'CUSTOM':
      return <FolderDot size={size} />;
    case 'SERVICE_DESK':
      return <FolderClock size={size} />;
    default:
      return <FolderCode size={size} />;
  }
};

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
  const { preferences, setNamespace } = usePreferences();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [workspaceExpanded, setWorkspaceExpanded] = useState(true);
  const [workspaceDropdownOpen, setWorkspaceDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateBoardModal, setShowCreateBoardModal] = useState(false);
  const [boards, setBoards] = useState<Board[]>([]);
  const scrumActiveSprintMap = useScrumBoardActiveSprintMap(boards);
  const [onboardingFirstRunOpen, setOnboardingFirstRunOpen] = useState(false);
  const [onboardingRepeatOpen, setOnboardingRepeatOpen] = useState(false);
  const [onboardingPreviewOpen, setOnboardingPreviewOpen] = useState(false);
  const wizardOffBootstrapRef = useRef(false);
  /** `undefined` = not loaded yet for current workspace */
  const [workspaceCaps, setWorkspaceCaps] = useState<WorkspaceCapabilities | undefined>(undefined);
  /** When current URL workspace is not in discovery list (e.g. ARCHIVED), hydrate label + lifecycle for sidebar (NG-091 Critical 11). */
  const [routeWorkspaceDetail, setRouteWorkspaceDetail] = useState<Workspace | null>(null);
  const sidebarPrefTouchedRef = useRef(false);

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
    void refreshCurrentUserFromServer();
  }, []);

  useEffect(() => {
    const syncFirstRunModal = () => {
      const u = getCurrentUser();
      if (!u) {
        setOnboardingFirstRunOpen(false);
        return;
      }
      const wizardEnabled = u.instance?.enableOnboardingWizard !== false;
      setOnboardingFirstRunOpen(wizardEnabled && u.onboardingFirstRunCompleted !== true);
    };
    syncFirstRunModal();
    window.addEventListener(IDENTITY_USER_UPDATED_EVENT, syncFirstRunModal);
    return () => window.removeEventListener(IDENTITY_USER_UPDATED_EVENT, syncFirstRunModal);
  }, []);

  useEffect(() => {
    if (onboardingPreviewOpen) return;

    const u = getCurrentUser();
    if (!u) return;
    if (u.instance?.enableOnboardingWizard !== false) return;
    if (u.onboardingFirstRunRedirected) return;
    if (wizardOffBootstrapRef.current) return;

    wizardOffBootstrapRef.current = true;
    void (async () => {
      try {
        const result = await runWizardOffFirstLoginBootstrap(navigate);
        if (result) {
          await refreshCurrentUserFromServer();
        }
      } catch (e) {
        console.error('Wizard-off onboarding bootstrap failed', e);
      } finally {
        const refreshed = getCurrentUser();
        if (!refreshed?.onboardingFirstRunRedirected) {
          wizardOffBootstrapRef.current = false;
        }
      }
    })();
  }, [navigate, onboardingPreviewOpen]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('onboardingPreview') !== '1') {
      setOnboardingPreviewOpen(false);
      return;
    }
    const env = (window as any)._env_?.REACT_APP_ENVIRONMENT as string | undefined;
    const host = window.location.hostname;
    const isLocal =
      env === 'development' ||
      env === 'self-hosted' ||
      host === 'localhost' ||
      host === '127.0.0.1';
    setOnboardingPreviewOpen(isLocal);
  }, [location.search]);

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
    if (sidebarPrefTouchedRef.current) return;
    setSidebarCollapsed(preferences.layout?.sidebarCollapsed ?? false);
  }, [preferences.layout?.sidebarCollapsed]);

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

  const filteredWorkspaces = useMemo(() => {
    if (!searchQuery) return workspaces;
    const query = searchQuery.toLowerCase();
    return workspaces.filter(w => 
      w.name.toLowerCase().includes(query) || 
      w.slug.toLowerCase().includes(query)
    );
  }, [workspaces, searchQuery]);

  const handleSelectWorkspace = (workspaceId: string) => {
    setSelectedWorkspaceId(workspaceId);
    setWorkspaceDropdownOpen(false);
    setSearchQuery('');
    // Navigate to activities by default
    navigate(`/workspaces/${workspaceId}/activities`);
  };

  const handleToggleSidebarCollapsed = () => {
    sidebarPrefTouchedRef.current = true;
    setSidebarCollapsed((prev) => {
      const next = !prev;
      void setNamespace('layout', { version: 1, sidebarCollapsed: next }, { source: 'user' });
      return next;
    });
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: sidebarCollapsed ? '64px 1fr' : 'var(--workspace-sidebar-width, 240px) 1fr',
        height: '100vh',
        transition: 'grid-template-columns 0.2s',
        background: '#fff',
        ['--workspace-sidebar-width' as string]: '240px',
      }}
    >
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
          <button onClick={handleToggleSidebarCollapsed} style={sidebarToggleStyle}>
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
              <div style={{ padding: '0 8px 8px 8px', position: 'relative' }}>
                <button onClick={() => setWorkspaceDropdownOpen(!workspaceDropdownOpen)} style={selectBtnStyle}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    {effectiveSelected ? getWorkspaceIcon(effectiveSelected.type, 14) : <Folders size={14} />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {effectiveSelected?.name || 'Select workspace'}
                    </span>
                  </span>
                  <ChevronDown size={14} style={{ transform: workspaceDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s', flexShrink: 0 }} />
                </button>
                
                {workspaceDropdownOpen && (
                  <div style={workspaceDropdownStyle}>
                    <input
                      type="text"
                      placeholder="Search workspaces..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={searchInputStyle}
                      autoFocus
                    />
                    <div style={{ maxHeight: 200, overflowY: 'auto' }}>
                      {filteredWorkspaces.length === 0 ? (
                        <div style={{ padding: 12, fontSize: 13, color: '#667085', textAlign: 'center' }}>
                          No workspaces found
                        </div>
                      ) : (
                        filteredWorkspaces.map((ws) => (
                          <div
                            key={ws.id}
                            onClick={() => handleSelectWorkspace(ws.id)}
                            style={{
                              ...workspaceItemStyle,
                              background: ws.id === effectiveSelected?.id ? '#F2F4F7' : 'transparent',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              {getWorkspaceIcon(ws.type, 14)}
                              <div>
                                <div style={{ fontWeight: 500 }}>{ws.name}</div>
                                <div style={{ fontSize: 11, color: '#667085', fontFamily: 'monospace' }}>{ws.slug}</div>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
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
                      <NavLink to={`/workspaces/${effectiveSelected.id}/wiki`} style={({ isActive }) => linkStyle(isActive)}><BookOpen size={16} /> Wiki</NavLink>
                      {workspaceCaps?.canViewWhiteboard !== false ? (
                        <NavLink to={`/workspaces/${effectiveSelected.id}/whiteboards`} style={({ isActive }) => linkStyle(isActive)}><Presentation size={16} /> Whiteboards</NavLink>
                      ) : null}
                      {routeWorkspaceDetail?.type === 'PORTFOLIO' ? (
                        <NavLink
                          to={`/workspaces/${effectiveSelected.id}/child-workspaces`}
                          style={({ isActive }) => linkStyle(isActive)}
                        >
                          <Briefcase size={16} /> Child Workspaces
                        </NavLink>
                      ) : null}
                      <div role="separator" aria-label="Custom boards" style={{ height: 1, background: '#D0D5DD', margin: '10px 12px 8px' }} />
                      {boards.map((board) => {
                        const IconComponent = getBoardIconComponent(board.type);
                        return (
                          <NavLink
                            key={board.id}
                            to={workspaceBoardNavPath(
                              effectiveSelected.id,
                              board,
                              scrumActiveSprintMap.get(board.id),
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
                      {workspaceCaps?.canViewArchive ? (
                        <NavLink to={`/workspaces/${effectiveSelected.id}/archive`} style={({ isActive }) => linkStyle(isActive)}>
                          <Archive size={16} /> Archive
                          {typeof workspaceCaps.archiveCounts?.total === 'number' && workspaceCaps.archiveCounts.total > 0
                            ? ` (${workspaceCaps.archiveCounts.total})`
                            : ''}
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
                <WorkspaceCollapsedMenu
                  workspaceId={effectiveSelected.id}
                  workspaceIcon={getWorkspaceIcon(effectiveSelected.type, 20)}
                  boards={boards}
                  scrumActiveSprintMap={scrumActiveSprintMap}
                  caps={workspaceCaps}
                  isPortfolio={routeWorkspaceDetail?.type === 'PORTFOLIO'}
                  onCreateBoard={() => setShowCreateBoardModal(true)}
                />
              </>
            )}
          </div>
        )}
      </aside>
      <div style={{ display: 'grid', gridTemplateRows: '56px 1fr' }}>
        <Topbar
          sidebarCollapsed={sidebarCollapsed}
          onLaunchOnboarding={() => setOnboardingRepeatOpen(true)}
          onOpenOnboardingTasks={() => {
            void navigateToOnboardingMissionsBoard(navigate).catch((e) => {
              showToast({
                variant: 'red',
                message: e instanceof Error ? e.message : 'Could not open onboarding tasks',
              });
            });
          }}
        />
        <main style={{ overflow: 'auto', background: '#fff' }}>
          {effectiveSelected?.lifecycleStatus === 'ARCHIVED' &&
          location.pathname.startsWith('/workspaces/') ? (
            <div
              style={{
                padding: '12px 20px',
                background: '#FFFAEB',
                borderBottom: '1px solid #FEC84B',
                color: '#7A2E0E',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <strong>Archived workspace.</strong> This workspace is inactive and hidden from discovery. You can still
              browse via this direct link; editing and most actions are blocked until an owner or administrator restores
              it.
            </div>
          ) : null}
          <ChallengePlayOverlay />
          <Outlet />
        </main>
      </div>
      <FirstSessionOnboardingModal
        mode="firstRun"
        open={onboardingPreviewOpen || onboardingFirstRunOpen}
        preview={onboardingPreviewOpen}
        onClose={() => {
          setOnboardingPreviewOpen(false);
          setOnboardingFirstRunOpen(false);
        }}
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
          workspaceType={effectiveSelected.type}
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
            navigate(`/workspaces/${effectiveSelected.id}/boards/${boardId}`);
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

const selectBtnStyle: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  background: '#fff',
  color: '#344054',
  fontSize: 13,
  cursor: 'pointer',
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

const workspaceDropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  background: '#fff',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  zIndex: 100,
  padding: 8,
};

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  fontSize: 13,
  outline: 'none',
  marginBottom: 8,
};

const workspaceItemStyle: React.CSSProperties = {
  padding: '8px 10px',
  borderRadius: 6,
  cursor: 'pointer',
  fontSize: 13,
};


