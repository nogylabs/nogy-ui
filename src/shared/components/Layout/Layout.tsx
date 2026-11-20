import { Outlet, NavLink, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Home, LayoutDashboard, Settings as SettingsIcon, ChevronDown, LogOut, Star, Filter, Search, Menu, FolderCode, FolderGit2, FolderRoot, FolderDot, FolderClock, ListTodo, Folders, CopyPlus, Briefcase, ClipboardList, LineChart, ChartGantt, PanelsTopLeft, BookOpen, Presentation, Archive, Circle, LoaderCircle, OctagonAlert, Clock3, CircleCheckBig, Gamepad2, Package } from 'lucide-react';
import Topbar from './Topbar';
import MobileAppBar from './MobileAppBar';
import MobileNavigationDrawer from './MobileNavigationDrawer';
import MobilePageChrome from './MobilePageChrome';
import WorkspaceCollapsedMenu from './WorkspaceCollapsedMenu';
import ChatWidget from '../chat/ChatWidget';
import CreateBoardModal from '../../../domains/boards/shared/components/CreateBoardModal';
import { getBoardIconComponent } from '../../../domains/boards/shared/boardTypeCatalog';
import { InstanceBrand, usePublicBrand } from '../LogoDisplay';
import PoweredByNoGira, { appVersionLabel } from '../PoweredByNoGira';
import FirstSessionOnboardingModal from '../../../domains/onboarding/components/FirstSessionOnboardingModal';
import WorkspaceSelector from '../WorkspaceSelector';
import useMediaQuery from '../../hooks/useMediaQuery';
import { getCurrentUser, IDENTITY_USER_UPDATED_EVENT, logout, refreshCurrentUserFromServer } from '../../lib/auth';
import { resolveUserAvatarSrc } from '../../avatar/resolveUserAvatarSrc';
import { useMeAvatarObjectUrl } from '../../avatar/useMeAvatarObjectUrl';
import { dicebearIdenticonUrl } from '../../avatar/dicebearIdenticonUrl';
import { STATUS_CATEGORY_META, type OperationalStatusCategory } from '../../lib/statusCategory';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../lib/viewportBreakpoints';
import {
  applyMobileOwnWorkAssignee,
  isMobileActivityListPath,
  readRememberedMobileActivityListQuery,
  rememberMobileActivityListQuery,
} from '../../lib/mobileOwnWorkQuery';
import { knowledgeFeedFromPath, knowledgeFeedHref } from '../../lib/knowledgeFeedPaths';
import ChallengePlayOverlay from '../../../domains/challenge/components/ChallengePlayOverlay';
import JoinChallengeByCodeModal from '../../../domains/challenge/components/attendee/JoinChallengeByCodeModal';
import { navigateToOnboardingMissionsBoard, runWizardOffFirstLoginBootstrap } from '../../../domains/onboarding/lib/onboarding-finish-navigation';
import { showToast } from '../toast';
import { workspaceBoardNavPath } from '../../../domains/boards/scrum/lib/scrum-board-url';
import { useScrumBoardActiveSprintMap } from '../../../domains/boards/scrum/hooks/useScrumBoardActiveSprintMap';
import { usePreferences } from '../../lib/usePreferences';
import DoneTimeConfirmHost from '../../../domains/activities/components/time/DoneTimeConfirmHost';
import { setDailyHoursMinutes } from '../../../domains/activities/components/time/format-minutes';
import { fetchWorkingCalendar } from '../../../domains/identity/api/working-calendar-api';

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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [joinChallengeOpen, setJoinChallengeOpen] = useState(false);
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
  const isMobileShell = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const { applicationName: publicAppName } = usePublicBrand();
  const [, setAccountAvatarTick] = useState(0);
  const sidebarPrefTouchedRef = useRef(false);
  const accountUser = getCurrentUser();
  const accountAvatarBlob = useMeAvatarObjectUrl(accountUser?.avatarFileId);
  const accountAvatarSrc = accountUser?.id
    ? resolveUserAvatarSrc(
        { userId: accountUser.id, avatarFileId: accountUser.avatarFileId ?? null },
        accountAvatarBlob,
      )
    : dicebearIdenticonUrl('anonymous');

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
    void fetchWorkingCalendar()
      .then((cal) => setDailyHoursMinutes(cal.dailyHoursMinutes))
      .catch(() => {
        /* keep default 8h day */
      });
  }, []);

  useEffect(() => {
    const syncFirstRunModal = () => {
      setAccountAvatarTick((n) => n + 1);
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

  /** Home hub routes (/home, /home/...) — no workspace in URL; keep picker empty until user chooses (MVP0).
   * Wiki and whiteboard feeds keep the selected workspace as their filter. */
  useEffect(() => {
    if (knowledgeFeedFromPath(location.pathname)) {
      const id = new URLSearchParams(location.search).get('workspaceIds');
      const next = id?.trim() || null;
      setSelectedWorkspaceId(next);
      return;
    }
    if (location.pathname.startsWith('/home') && selectedWorkspaceId !== null) {
      setSelectedWorkspaceId(null);
    }
  }, [location.pathname, location.search, selectedWorkspaceId]);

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
    const feed = knowledgeFeedFromPath(location.pathname);
    setSelectedWorkspaceId(workspaceId);
    setMobileDrawerOpen(false);
    if (feed) {
      if (!workspaceId) {
        try {
          sessionStorage.removeItem(SELECTED_WS_KEY);
          window.dispatchEvent(new Event('nogira-workspace-changed'));
        } catch {
          /* ignore */
        }
      }
      navigate(knowledgeFeedHref(feed, workspaceId));
      return;
    }
    if (workspaceId) {
      if (isMobileShell) {
        const params = applyMobileOwnWorkAssignee(new URLSearchParams());
        navigate(`/workspaces/${workspaceId}/activities?${params.toString()}`);
      } else {
        navigate(`/workspaces/${workspaceId}/activities`);
      }
      return;
    }
    try {
      sessionStorage.removeItem(SELECTED_WS_KEY);
      window.dispatchEvent(new Event('nogira-workspace-changed'));
    } catch {
      /* ignore */
    }
    if (isMobileShell) {
      const params = applyMobileOwnWorkAssignee(new URLSearchParams());
      navigate(`/home/search?${params.toString()}`);
    } else {
      navigate('/home/search');
    }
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

  // Mobile: remember activity-list query so Wiki/Whiteboards → category can restore filters (NGB-090).
  // Do not re-force assigneeIds — that locked cleared Myself (NGB-092 / NG-734-P26).
  useEffect(() => {
    if (!isMobileShell) return;
    if (!isMobileActivityListPath(location.pathname)) return;
    rememberMobileActivityListQuery(location.search);
  }, [isMobileShell, location.pathname, location.search]);

  const onMobileKnowledgeFeed =
    location.pathname === '/home/wiki' ||
    location.pathname === '/home/whiteboards' ||
    location.pathname.includes('/wiki') ||
    location.pathname.includes('/whiteboards');

  /** Only highlight ALL / status categories on activity-list routes (NGB-113). */
  const activeCategory = (() => {
    if (!isMobileActivityListPath(location.pathname)) return null;
    const tokens = (new URLSearchParams(location.search).get('statusCategories') || '')
      .split(',')
      .map((value) => value.trim().toUpperCase())
      .filter(Boolean);
    return tokens.length === 1 && MOBILE_CATEGORIES.some((category) => category.key === tokens[0])
      ? tokens[0]
      : 'ALL';
  })();

  const openKnowledgeModule = (module: 'wiki' | 'whiteboards') => {
    setMobileDrawerOpen(false);
    if (isMobileShell && isMobileActivityListPath(location.pathname)) {
      rememberMobileActivityListQuery(location.search);
    }
    navigate(knowledgeFeedHref(module, effectiveSelected?.id ?? null));
  };

  const navigateToActivityCategory = (category: OperationalStatusCategory | 'ALL') => {
    const feedWorkspaceId = knowledgeFeedFromPath(location.pathname)
      ? new URLSearchParams(location.search).get('workspaceIds')?.trim() || null
      : null;
    const workspaceId = effectiveSelected?.id ?? feedWorkspaceId;
    const path = workspaceId
      ? `/workspaces/${workspaceId}/activities`
      : '/home/search';
    const nextParams = location.pathname === path
      ? new URLSearchParams(location.search)
      : readRememberedMobileActivityListQuery();
    nextParams.delete('cursor');
    nextParams.delete('statusKeys');
    nextParams.delete('statusCategory');
    // Knowledge-feed URLs use workspaceIds; do not carry that into activity list query.
    nextParams.delete('workspaceIds');
    if (category === 'ALL') nextParams.delete('statusCategories');
    else nextParams.set('statusCategories', category);
    // Preserve remembered filters (including cleared Myself) — NGB-113 / NGDEV-454-PX7.
    // Cold entry (login / enroll / All Workspaces) still applies Myself elsewhere.
    rememberMobileActivityListQuery(nextParams.toString());
    const query = nextParams.toString();
    navigate(query ? `${path}?${query}` : path);
    setMobileDrawerOpen(false);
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
        gridTemplateColumns: isMobileShell ? 'minmax(0, 1fr)' : sidebarCollapsed ? '64px 1fr' : 'var(--workspace-sidebar-width, 240px) 1fr',
        height: '100dvh',
        minWidth: 0,
        overflow: 'hidden',
        transition: isMobileShell ? undefined : 'grid-template-columns 0.2s',
        background: 'var(--ng-shell-sidebar, var(--ng-surface-chrome, #fff))',
        ['--workspace-sidebar-width' as string]: '240px',
      }}
    >
      {!isMobileShell ? (
      <aside
        className="ng-shell-aside"
        style={{
          borderRight: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
          overflowX: 'hidden',
          overflowY: 'auto',
          minHeight: 0,
          background: 'var(--ng-shell-sidebar, var(--ng-surface-chrome, #fff))',
          color: 'var(--ng-shell-fg, var(--ng-fg, #111827))',
        }}
      >
        <div style={sidebarHeaderStyle}>
          {!sidebarCollapsed && (
            <button 
              type="button"
              onClick={() => navigate('/home')}
              style={brandButtonStyle}
            >
              <InstanceBrand size={24} />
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
              <NavLink to="/home/products-services" style={({ isActive }) => linkStyle(isActive)}><Package size={16} /> Products &amp; Services</NavLink>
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
                        <NavLink to={`/workspaces/${effectiveSelected.id}/forms`} style={({ isActive }) => linkStyle(isActive)}>
                          <ClipboardList size={16} /> Forms
                        </NavLink>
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
            <PoweredByNoGira />
          </>
        )}
        
        {sidebarCollapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 8px' }}>
            <NavLink to="/home" end style={({ isActive }) => iconOnlyStyle(isActive)}><Home size={20} /></NavLink>
            <NavLink to="/home/my-work" style={({ isActive }) => iconOnlyStyle(isActive)}><ClipboardList size={20} /></NavLink>
            <NavLink to="/home/search" style={({ isActive }) => iconOnlyStyle(isActive)}><Search size={20} /></NavLink>
            <NavLink to="/home/workspaces" style={({ isActive }) => iconOnlyStyle(isActive)}><Briefcase size={20} /></NavLink>
            <NavLink to="/home/products-services" style={({ isActive }) => iconOnlyStyle(isActive)} title="Products & Services"><Package size={20} /></NavLink>
            <NavLink to="/home/dashboards" style={({ isActive }) => iconOnlyStyle(isActive)}><LayoutDashboard size={20} /></NavLink>
            <NavLink to="/home/favorites" style={({ isActive }) => iconOnlyStyle(isActive)}><Star size={20} /></NavLink>
            <NavLink to="/home/filters" style={({ isActive }) => iconOnlyStyle(isActive)}><Filter size={20} /></NavLink>
            <NavLink to="/home/boards" style={({ isActive }) => iconOnlyStyle(isActive)}><PanelsTopLeft size={20} /></NavLink>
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
      ) : null}
      <div key="route-content" style={{ display: 'grid', gridTemplateRows: isMobileShell ? 'auto minmax(0, 1fr)' : '56px minmax(0, 1fr)', minWidth: 0, minHeight: 0, overflow: 'hidden' }}>
        {isMobileShell ? (
          <MobileAppBar
            title={`${publicAppName || 'NoGira'} • ${effectiveSelected?.name || 'All Workspaces'}`}
            onMenu={() => setMobileDrawerOpen(true)}
            action={
              <button
                type="button"
                aria-label="Manage account"
                onClick={() => navigate('/account')}
                style={mobileAccountButtonStyle}
              >
                <img src={accountAvatarSrc} alt="" style={mobileAccountAvatarStyle} />
              </button>
            }
          />
        ) : (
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
          <ChallengePlayOverlay />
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
              sheetTitle="Select space"
              allOptionLabel="All spaces"
            />
          </div>
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <div style={mobileDrawerLabelStyle}>Activities (Category)</div>
          <button
            type="button"
            onClick={() => navigateToActivityCategory('ALL')}
            style={mobileDrawerItemStyle(activeCategory === 'ALL')}
            aria-current={activeCategory === 'ALL' ? 'page' : undefined}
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
              aria-current={activeCategory === key ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden />
              <span>{STATUS_CATEGORY_META[key].label.toUpperCase()}</span>
            </button>
          ))}
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <button
            type="button"
            onClick={() => openKnowledgeModule('wiki')}
            style={mobileDrawerItemStyle(
              onMobileKnowledgeFeed &&
                (location.pathname === '/home/wiki' || location.pathname.includes('/wiki')),
            )}
            aria-current={
              onMobileKnowledgeFeed &&
              (location.pathname === '/home/wiki' || location.pathname.includes('/wiki'))
                ? 'page'
                : undefined
            }
          >
            <BookOpen size={18} />
            <span>Wiki</span>
          </button>
          <button
            type="button"
            onClick={() => openKnowledgeModule('whiteboards')}
            style={mobileDrawerItemStyle(
              onMobileKnowledgeFeed &&
                (location.pathname === '/home/whiteboards' ||
                  location.pathname.includes('/whiteboards')),
            )}
            aria-current={
              onMobileKnowledgeFeed &&
              (location.pathname === '/home/whiteboards' ||
                location.pathname.includes('/whiteboards'))
                ? 'page'
                : undefined
            }
          >
            <Presentation size={18} />
            <span>Whiteboards</span>
          </button>
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setJoinChallengeOpen(true);
            }}
            style={mobileDrawerItemStyle(false)}
          >
            <Gamepad2 size={18} />
            <span>Challenges</span>
          </button>
        </div>

        <div role="separator" style={mobileDrawerDividerStyle} />
        <div style={mobileDrawerSectionStyle}>
          <button type="button" onClick={logout} style={mobileDrawerItemStyle(false)}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
          {appVersionLabel() ? (
            <p style={{ margin: '4px 16px 12px', textAlign: 'center', fontSize: 12, color: '#b0b0bc' }}>{appVersionLabel()}</p>
          ) : null}
        </div>
      </MobileNavigationDrawer>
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
      {isMobileShell ? null : <ChatWidget />}
      <JoinChallengeByCodeModal isOpen={joinChallengeOpen} onClose={() => setJoinChallengeOpen(false)} />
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
      <DoneTimeConfirmHost />
    </div>
  );
}

const sidebarHeaderStyle: React.CSSProperties = {
  height: 56,
  padding: '0 12px',
  borderBottom: '1px solid var(--ng-shell-border, var(--ng-border, #EAECF0))',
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
  color: 'var(--ng-shell-fg, var(--ng-fg, #111827))',
};

const sidebarToggleStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  padding: 6,
  borderRadius: 6,
  color: 'var(--ng-shell-fg, var(--ng-fg, #344054))',
  display: 'flex',
  alignItems: 'center',
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: 11,
  color: 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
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
    color: active
      ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
      : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
    textDecoration: 'none',
    background: active ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
    fontWeight: active ? 500 : 400,
    transition: 'all 0.2s',
  };
}

function iconOnlyStyle(active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    margin: '0 8px',
    borderRadius: 6,
    color: active
      ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
      : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
    background: active ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
    textDecoration: 'none',
  };
}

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
  color: 'var(--ng-shell-fg, var(--ng-fg, #344054))',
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

const mobileAccountAvatarStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: '50%',
  objectFit: 'cover',
};

const mobileAccountButtonStyle: React.CSSProperties = {
  width: 40,
  height: 40,
  border: 0,
  borderRadius: 8,
  background: 'transparent',
  color: 'var(--ng-shell-header-fg, var(--ng-fg, #344054))',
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
  background: 'var(--ng-shell-border, var(--ng-border, #EAECF0))',
  margin: '10px 16px',
};

const mobileDrawerLabelStyle: React.CSSProperties = {
  padding: '8px 12px',
  color: 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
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
    background: active ? 'var(--ng-shell-selected, var(--ng-selected, #F2F4F7))' : 'transparent',
    color: active
      ? 'var(--ng-shell-selected-fg, var(--ng-shell-fg, var(--ng-fg, #111827)))'
      : 'var(--ng-shell-muted, var(--ng-fg-muted, #667085))',
    fontSize: 14,
    fontWeight: active ? 700 : 500,
    textAlign: 'left',
    cursor: 'pointer',
  };
}


