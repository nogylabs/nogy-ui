import { activityHref } from '../../shared/routing/readable-path';
import PagePublicationDialog from '../../domains/portals/components/PagePublicationDialog';
import ActivityDetailOverlay from '../../domains/activities/components/ActivityDetailOverlay';
import ActivityDetailModal from '../../domains/activities/components/ActivityDetailModal';
import {isMobileShellViewport} from '../../shared/lib/viewportBreakpoints';
import {useNavigate} from 'react-router-dom';
import AgentQueue from '../../domains/portals/pages/AgentQueue';
import { subscribeActivityUpdated } from '../../domains/activities/lib/activity-updated-bridge';
import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes, Navigate, useParams } from 'react-router-dom';
import Layout from '../../shared/components/Layout/Layout';
import WorkspaceRouteResolver from './WorkspaceRouteResolver';
import WorkspaceContentGate from './WorkspaceContentGate';
import { useWorkspaceRouteIds } from '../../shared/routing/workspace-route';
import SettingsLayout from '../../shared/components/Layout/SettingsLayout';
import { NgLoading } from '../../shared/loading';

import Home from '../../domains/workspaces/pages/Home';
import MyWork from '../../domains/activities/pages/MyWork';
import Workspaces from '../../domains/workspaces/pages/Workspaces';
import ChildWorkspaces from '../../domains/workspaces/pages/ChildWorkspaces';
import Dashboards from '../../domains/activities/pages/Dashboards';
import Favorites from '../../domains/activities/pages/Favorites';
import Filters from '../../domains/activities/pages/Filters';
import Search from '../../domains/activities/pages/Search';
import MobileWhiteboardFeedPage from '../../domains/whiteboards/pages/MobileWhiteboardFeedPage';
import ActivitiesList from '../../domains/activities/pages/ActivitiesList';
import KanbanBoard from '../../domains/boards/kanban/pages/KanbanBoard';
import Browse from '../../domains/activities/pages/Browse';
import LegacyActivityRedirect from '../../domains/activities/pages/LegacyActivityRedirect';
import Settings from '../../domains/workspaces/pages/Settings';
import WorkspacePlanShell from '../../domains/workspaces/pages/WorkspacePlanShell';
import WhiteboardListPage from '../../domains/whiteboards/pages/WhiteboardListPage';
import WhiteboardEditorPage from '../../domains/whiteboards/pages/WhiteboardEditorPage';
import HomeBoards from '../../domains/boards/pages/HomeBoards';
import ProductsServicesPage from '../../domains/catalogue/pages/ProductsServicesPage';
import ManageWorkspaces from '../../domains/workspaces/pages/ManageWorkspaces';
import HelpCentreSettings from '../../domains/portals/pages/HelpCentreSettings';
import PortalConfigurationHub from '../../domains/portals/pages/PortalConfigurationHub';
import PortalConfigurationSection from '../../domains/portals/pages/PortalConfigurationSection';
import WorkspaceSettings from '../../domains/workspaces/pages/WorkspaceSettings';
import WorkspaceLandingRedirect from '../../domains/workspaces/pages/WorkspaceLandingRedirect';
import WorkspaceArchive from '../../domains/workspaces/pages/WorkspaceArchive';
import SystemSettings from '../../domains/identity/pages/SystemSettings';
import GlobalSettingsHub from '../../domains/identity/pages/GlobalSettingsHub';
import WorkspaceSettingsHub from '../../domains/identity/pages/WorkspaceSettingsHub';
import WorkingCalendarSettings from '../../domains/identity/pages/WorkingCalendarSettings';
import SystemNotifications from '../../domains/identity/pages/SystemNotifications';
import SystemWorkerHealth from '../../domains/identity/pages/SystemWorkerHealth';
import SystemNotificationDefaults from '../../domains/identity/pages/SystemNotificationDefaults';
import ManageUsers from '../../domains/identity/pages/ManageUsers';
import SystemFormsPage from '../../domains/forms/pages/SystemFormsPage';
import WorkspaceFormsPage from '../../domains/forms/pages/WorkspaceFormsPage';
import ManageApps from '../../domains/workspaces/pages/ManageApps';
import ManageAccount from '../../domains/identity/pages/ManageAccount';
import PeopleToAccountRedirect from '../../domains/identity/pages/PeopleToAccountRedirect';
import MyTimePage from '../../domains/identity/pages/MyTimePage';
import ConfigureLayout from '../../domains/identity/pages/ConfigureLayout';
import ActivityTypes from '../../domains/activity-types/pages/ActivityTypes';
import ActivityTypeSchemes from '../../domains/activity-types/pages/ActivityTypeSchemes';
import SchemeBuilderLevels from '../../domains/activity-types/pages/SchemeBuilderLevels';
import ActivityStatuses from '../../domains/activity-flows/pages/ActivityStatuses';
import ActivityFields from '../../domains/activity-fields/pages/ActivityFields';
import SystemActivityFieldDefaults from '../../domains/priorities/pages/SystemActivityFieldDefaults';
import ActivityFieldSchemes from '../../domains/activity-fields/pages/ActivityFieldSchemes';
import FieldSchemeBuilder from '../../domains/activity-fields/pages/FieldSchemeBuilder';
import ActivityScreens from '../../domains/activity-screens/pages/ActivityScreens';
import ScreenEditor from '../../domains/activity-screens/pages/ScreenEditor';
import ScreenSchemes from '../../domains/activity-screens/pages/ScreenSchemes';
import ScreenSchemeBuilder from '../../domains/activity-screens/pages/ScreenSchemeBuilder';
import ActivityScreenSchemes from '../../domains/activity-screens/pages/ActivityScreenSchemes';
import NotificationTemplates from '../../domains/notifications/pages/NotificationTemplates';
import NotificationSchemes from '../../domains/notifications/pages/NotificationSchemes';
import PermissionSchemes from '../../domains/access-control/pages/PermissionSchemes';
import Login from '../../domains/identity/pages/Login';
import Register from '../../domains/identity/pages/Register';
import AccessRequest from '../../domains/identity/pages/AccessRequest';
import ForgotPassword from '../../domains/identity/pages/ForgotPassword';
import ResetPassword from '../../domains/identity/pages/ResetPassword';
import Activate from '../../domains/identity/pages/Activate';
import Forbidden from '../../domains/identity/pages/Forbidden';
import AccessRequests from '../../domains/identity/pages/AccessRequests';
import PrivateRoute from '../../domains/identity/components/PrivateRoute';
import AdminRoute from '../../domains/identity/components/AdminRoute';
import RootRedirect from '../../domains/identity/components/RootRedirect';
import GuestOnlyRoute from './GuestOnlyRoute';
import SetupGate from '../../domains/setup/components/SetupGate';
import Setup from '../../domains/setup/pages/Setup';
import ChallengeAdminListPage from '../../domains/challenge/pages/ChallengeAdminListPage';
import ChallengeAdminEditPage from '../../domains/challenge/pages/ChallengeAdminEditPage';
import ChallengePresenterPage from '../../domains/challenge/pages/ChallengePresenterPage';
import ChallengeJoinPage from '../../domains/challenge/pages/ChallengeJoinPage';
import PublicFormPage from '../../domains/forms/pages/PublicFormPage';
import ChallengeWaitingPage from '../../domains/challenge/pages/ChallengeWaitingPage';

/** NG-749-P2 — route-level lazy wiki pages (shared desktop + mobile entry). */
const WorkspaceWikiPage = lazy(() => import('../../domains/wiki/pages/WorkspaceWikiPage'));
const MobileWikiFeedPage = lazy(() => import('../../domains/wiki/pages/MobileWikiFeedPage'));

/** NG-752 — keep recharts / reactflow out of the cold main chunk. */
const WorkspaceInsightsShell = lazy(() => import('../../domains/workspaces/pages/WorkspaceInsightsShell'));
const ActivityFlows = lazy(() => import('../../domains/activity-flows/pages/ActivityFlows'));
const FlowEditor = lazy(() => import('../../domains/activity-flows/pages/FlowEditor'));
const ActivityFlowSchemes = lazy(() => import('../../domains/activity-flows/pages/ActivityFlowSchemes'));
const FlowSchemeBuilder = lazy(() => import('../../domains/activity-flows/pages/FlowSchemeBuilder'));

function LazyPageFallback({ label }: { label: string }) {
  return <NgLoading variant="page" label={label} size="lg" />;
}

function LazyPageRoute({ children, label }: { children: ReactNode; label: string }) {
  return <Suspense fallback={<LazyPageFallback label={label} />}>{children}</Suspense>;
}

function LazyWikiRoute({ children }: { children: ReactNode }) {
  return <LazyPageRoute label="Loading wiki…">{children}</LazyPageRoute>;
}

function WorkspaceFormsRedirect() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  return <Navigate to={`${workspacePath}/forms`} replace />;
}

function RedirectReportToInsights() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  if (!workspaceId) return <Navigate to="/home" replace />;
  return <Navigate to={`${workspacePath}/insights`} replace />;
}

function LegacyPortalSettingsRedirect() {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  if (!workspaceId) return <Navigate to="/home" replace />;
  return <Navigate to={`${workspacePath}/settings/configuration`} replace />;
}

function QueueActivity({activityId,conversation,onClose}:{activityId:string;conversation:ReactNode;onClose:()=>Promise<boolean>}){
  const navigate=useNavigate();
  const {workspaceId}=useWorkspaceRouteIds();
  const Panel=isMobileShellViewport()?ActivityDetailModal:ActivityDetailOverlay;
  return <Panel key={activityId} activityId={activityId} conversation={conversation} onClose={onClose}
    onExpand={async (id, path) => { if (workspaceId && await onClose()) navigate(activityHref(workspaceId, id, path)); }}/>;
}
function renderQueueActivity(activityId:string,conversation:ReactNode,onClose:()=>Promise<boolean>){
  return <QueueActivity {...{activityId,conversation,onClose}}/>;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<SetupGate />}>
      {/* Public routes */}
      <Route path="/setup" element={<Setup />} />
      <Route element={<GuestOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="/access-request" element={<AccessRequest />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/activate/:token" element={<Activate />} />
      <Route path="/forbidden" element={<Forbidden />} />
      <Route path="/challenges/join/:joinToken" element={<ChallengeJoinPage />} />
      <Route path="/form/:code" element={<PublicFormPage />} />

      {/* Protected routes (any authenticated user) */}
      <Route element={<PrivateRoute />}>
        <Route path="/" element={<RootRedirect />} />
        <Route element={<Layout />}>
          <Route path="/browse/:key" element={<LegacyActivityRedirect />} />
          <Route path="/activities/:key" element={<LegacyActivityRedirect />} />
          <Route path="/home" element={<Home />} />
          <Route path="/home/my-work" element={<MyWork />} />
          <Route path="/home/workspaces" element={<Workspaces />} />
          <Route path="/home/dashboards" element={<Dashboards />} />
          <Route path="/home/favorites" element={<Favorites />} />
          <Route path="/home/search" element={<Search />} />
          <Route
            path="/home/wiki"
            element={
              <LazyWikiRoute>
                <MobileWikiFeedPage />
              </LazyWikiRoute>
            }
          />
          <Route path="/home/whiteboards" element={<MobileWhiteboardFeedPage />} />
          <Route path="/home/filters" element={<Filters />} />
          <Route path="/home/boards" element={<HomeBoards />} />
          <Route path="/home/products-services" element={<ProductsServicesPage />} />
          <Route path="/home/configure-layout" element={<Navigate to="/account/configure-layout" replace />} />
          <Route path="/workspaces" element={<Navigate to="/home" replace />} />
          <Route path="/account/configure-layout" element={<ConfigureLayout />} />
          <Route path="/account/time" element={<MyTimePage />} />
          <Route path="/account" element={<ManageAccount />} />
          <Route path="/account/:userId" element={<ManageAccount />} />
          <Route path="/people/:userId" element={<PeopleToAccountRedirect />} />
          <Route path="/challenges/:id/waiting" element={<ChallengeWaitingPage />} />
        </Route>
        <Route element={<WorkspaceRouteResolver />}>
          <Route element={<Layout />}>
            <Route element={<WorkspaceContentGate />}>
              <Route path="/workspaces/:workspaceId" element={<WorkspaceLandingRedirect />} />
              <Route path="/workspaces/:workspaceId/activities" element={<ActivitiesList />} />
              <Route path="/workspaces/:workspaceId/activities/:key" element={<Browse />} />
              <Route path="/workspaces/:workspaceId/boards/:boardId" element={<KanbanBoard renderQueue={(id,name,config)=><AgentQueue subscribeActivityUpdated={subscribeActivityUpdated} renderActivity={renderQueueActivity} key={id} board={{id,name,...config}}/>} />} />
              <Route
                path="/workspaces/:workspaceId/insights"
                element={
                  <LazyPageRoute label="Loading insights…">
                    <WorkspaceInsightsShell />
                  </LazyPageRoute>
                }
              />
              <Route path="/workspaces/:workspaceId/plan" element={<WorkspacePlanShell />} />
              <Route
                path="/workspaces/:workspaceId/wiki"
                element={
                  <LazyWikiRoute>
                    <WorkspaceWikiPage renderVisibility={(wid,pid)=><PagePublicationDialog key={pid} workspaceId={wid} pageId={pid}/>}/>
                  </LazyWikiRoute>
                }
              />
              <Route path="/workspaces/:workspaceId/child-workspaces" element={<ChildWorkspaces />} />
              <Route
                path="/workspaces/:workspaceId/wiki/pages/:pageId"
                element={
                  <LazyWikiRoute>
                    <WorkspaceWikiPage renderVisibility={(wid,pid)=><PagePublicationDialog key={pid} workspaceId={wid} pageId={pid}/>}/>
                  </LazyWikiRoute>
                }
              />
              <Route
                path="/workspaces/:workspaceId/wiki/:pageId"
                element={
                  <LazyWikiRoute>
                    <WorkspaceWikiPage renderVisibility={(wid,pid)=><PagePublicationDialog key={pid} workspaceId={wid} pageId={pid}/>}/>
                  </LazyWikiRoute>
                }
              />
              <Route
                path="/workspaces/:workspaceId/wiki/:pageId/:slug"
                element={
                  <LazyWikiRoute>
                    <WorkspaceWikiPage renderVisibility={(wid,pid)=><PagePublicationDialog key={pid} workspaceId={wid} pageId={pid}/>}/>
                  </LazyWikiRoute>
                }
              />
              <Route path="/workspaces/:workspaceId/whiteboards" element={<WhiteboardListPage />} />
              <Route path="/workspaces/:workspaceId/whiteboards/:whiteboardId" element={<WhiteboardEditorPage />} />
              <Route path="/workspaces/:workspaceId/report" element={<RedirectReportToInsights />} />
              <Route path="/workspaces/:workspaceId/forms" element={<WorkspaceFormsPage />} />
              <Route path="/workspaces/:workspaceId/portals/:portalId/queue" element={<AgentQueue subscribeActivityUpdated={subscribeActivityUpdated} renderActivity={renderQueueActivity}/>}/>
              <Route path="/workspaces/:workspaceId/settings/configuration/:kind/:section" element={<PortalConfigurationSection />} />
              <Route path="/workspaces/:workspaceId/settings/configuration" element={<PortalConfigurationHub />} />
              <Route path="/workspaces/:workspaceId/settings/portals/:portalId?" element={<LegacyPortalSettingsRedirect />} />
              <Route path="/workspaces/:workspaceId/settings" element={<WorkspaceSettings renderPortal={type => <PortalConfigurationHub scope={type} />} />} />
              <Route path="/workspaces/:workspaceId/settings/defaults" element={<WorkspaceSettings renderPortal={type => <PortalConfigurationHub scope={type} />} />} />
              <Route path="/workspaces/:workspaceId/settings/forms" element={<WorkspaceFormsRedirect />} />
              <Route path="/workspaces/:workspaceId/archive" element={<WorkspaceArchive />} />
            </Route>
          </Route>
        </Route>
      </Route>

      {/* Admin-only routes (System Admin) */}
      <Route element={<AdminRoute />}>
        <Route element={<SettingsLayout />}>
          <Route path="/settings/global" element={<GlobalSettingsHub />} />
          <Route path="/settings/workspace-settings" element={<WorkspaceSettingsHub />} />
          <Route path="/settings/help-centre" element={<HelpCentreSettings />} />
          <Route path="/settings/portals" element={<Navigate to="/settings/help-centre" replace />} />
          <Route path="/settings/system" element={<SystemSettings />} />
          <Route path="/settings/working-calendar" element={<WorkingCalendarSettings />} />
          <Route path="/settings/notifications" element={<SystemNotifications />} />
          <Route path="/settings/worker-health" element={<SystemWorkerHealth />} />
          <Route path="/settings/notifications/default" element={<SystemNotificationDefaults />} />
          <Route path="/settings/notifications/defaults" element={<Navigate to="/settings/notifications/default" replace />} />
          <Route path="/settings/notifications/templates" element={<NotificationTemplates />} />
          <Route path="/settings/notifications/schemes" element={<NotificationSchemes />} />
          <Route path="/settings/notification-templates" element={<Navigate to="/settings/notifications/templates" replace />} />
          <Route path="/settings/notification-schemes" element={<Navigate to="/settings/notifications/schemes" replace />} />
          <Route path="/settings/workspaces" element={<ManageWorkspaces />} />
          <Route path="/settings/users" element={<ManageUsers />} />
          <Route path="/settings/forms" element={<SystemFormsPage />} />
          <Route path="/settings/access-requests" element={<AccessRequests />} />
          <Route path="/settings/apps" element={<ManageApps />} />
          <Route path="/settings/activity-types" element={<ActivityTypes />} />
          <Route path="/settings/activity-schemes" element={<ActivityTypeSchemes />} />
          <Route path="/settings/activity-schemes/new" element={<SchemeBuilderLevels />} />
          <Route path="/settings/activity-schemes/:id" element={<SchemeBuilderLevels />} />
          <Route
            path="/settings/activity-flows"
            element={
              <LazyPageRoute label="Loading activity flows…">
                <ActivityFlows />
              </LazyPageRoute>
            }
          />
          <Route
            path="/settings/activity-flow-schemes"
            element={
              <LazyPageRoute label="Loading flow schemes…">
                <ActivityFlowSchemes />
              </LazyPageRoute>
            }
          />
          <Route path="/settings/activity-fields" element={<ActivityFields />} />
          <Route path="/settings/activity-fields/default" element={<SystemActivityFieldDefaults />} />
          <Route path="/settings/activity-field-schemes" element={<ActivityFieldSchemes />} />
          <Route path="/settings/activity-field-schemes/:id" element={<FieldSchemeBuilder />} />
          <Route path="/settings/activity-screens" element={<ActivityScreens />} />
          <Route path="/settings/activity-screens/:id" element={<ScreenEditor />} />
          <Route path="/settings/activity-screen-schemes" element={<ScreenSchemes />} />
          <Route path="/settings/activity-screen-schemes/new" element={<ScreenSchemeBuilder />} />
          <Route path="/settings/activity-screen-schemes/:id" element={<ScreenSchemeBuilder />} />
          <Route path="/settings/activity-statuses" element={<ActivityStatuses />} />
          <Route
            path="/settings/activity-flows/:id"
            element={
              <LazyPageRoute label="Loading flow editor…">
                <FlowEditor />
              </LazyPageRoute>
            }
          />
          <Route
            path="/settings/activity-flow-schemes/:id"
            element={
              <LazyPageRoute label="Loading flow scheme…">
                <FlowSchemeBuilder />
              </LazyPageRoute>
            }
          />
          <Route path="/settings/permission-schemes" element={<PermissionSchemes />} />
          <Route path="/settings/challenges" element={<ChallengeAdminListPage />} />
          <Route path="/settings/challenges/:id/present" element={<ChallengePresenterPage />} />
          <Route path="/settings/challenges/:id" element={<ChallengeAdminEditPage />} />
        </Route>
      </Route>
      </Route>
    </Routes>
  );
}
