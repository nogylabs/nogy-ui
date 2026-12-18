import SettingsHeader, { settingsPageTitleStyle } from '../../../shared/components/settings/SettingsHeader';
import WorkspaceOrganisations from '../components/WorkspaceOrganisations';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, Pencil, Settings } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import WorkspaceSettingsWizard from '../components/WorkspaceSettingsWizard/WorkspaceSettingsWizard';
import WorkspaceMembersPanel from '../components/membership/WorkspaceMembersPanel';
import PermissionMatrix from '../components/permission-matrix/PermissionMatrix';
import WorkspaceNotificationMatrix from '../components/notification-matrix/WorkspaceNotificationMatrix';
import WorkspacePriorityDefaults from '../components/priority-defaults/WorkspacePriorityDefaults';
import WorkspaceEstimationDefaults from '../components/estimation-defaults/WorkspaceEstimationDefaults';
import WorkspaceCatalogueSettingsPanel from '../components/WorkspaceCatalogueSettingsPanel';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import ActionButton from '../../../shared/components/ActionButton';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ContextualFieldSchemeEditModal from '../components/ContextualFieldSchemeEditModal';
import ContextualScreenEditModal from '../components/ContextualScreenEditModal';
import ContextualTypeSchemeEditModal from '../components/ContextualTypeSchemeEditModal';
import ContextualFlowSchemeEditModal from '../components/ContextualFlowSchemeEditModal';
import ContextualScreenSchemeEditModal from '../components/ContextualScreenSchemeEditModal';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import {
  configEditPencilTooltip,
  isConfigEditPencilDisabled,
  shouldShowConfigEditPencil,
  type ConfigEditCapability,
  type ConfigEditKind,
} from '../lib/config-edit-capability';
const VALID_SETTINGS_TABS = new Set([
  'access',
  'permissions',
  'schemes',
  'products-services',
  'notifications',
  'defaults',
  'portal',
]);
type SettingsTab =
  | 'access'
  | 'permissions'
  | 'schemes'
  | 'products-services'
  | 'notifications'
  | 'defaults'
  | 'portal';

type WorkspaceSchemes = {
  screenScheme: any;
  activityTypeScheme: any;
  fieldScheme: any;
  activityFlowSchema: any;
  hasActivities: boolean;
};

type WorkspaceCaps = {
  canAccessWorkspaceSettings: boolean;
  canConfigureWorkspace: boolean;
  canManageBoards: boolean;
};

export default function WorkspaceSettings({ renderPortal }: { renderPortal?: (type: 'DOCUMENTATION' | 'SERVICE_DESK') => React.ReactNode }) {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const { workspaceId } = useWorkspaceRouteIds();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  // Legacy path /settings/defaults must keep the same SegmentedTabs chrome as ?tab=notifications
  const onDefaultsPath = /\/settings\/defaults\/?$/.test(location.pathname);
  const activeTab: SettingsTab = onDefaultsPath
    ? 'defaults'
    : rawTab && VALID_SETTINGS_TABS.has(rawTab)
      ? (rawTab as SettingsTab)
      : 'access';
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<any>(null);
  const [schemes, setSchemes] = useState<WorkspaceSchemes | null>(null);
  const [screenSchemeDetails, setScreenSchemeDetails] = useState<any>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [visibilityDraft, setVisibilityDraft] = useState<'OPEN' | 'PRIVATE'>('OPEN');
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [visibilityMsg, setVisibilityMsg] = useState('');
  const [caps, setCaps] = useState<WorkspaceCaps | null>(null);
  const [fieldSchemeModalOpen, setFieldSchemeModalOpen] = useState(false);
  const [screenModalScreenId, setScreenModalScreenId] = useState<string | null>(null);
  const [typeSchemeModalOpen, setTypeSchemeModalOpen] = useState(false);
  const [flowSchemaModalOpen, setFlowSchemaModalOpen] = useState(false);
  const [screenSchemeModalOpen, setScreenSchemeModalOpen] = useState(false);

  const portalType = workspace?.type === 'DOCUMENTATION' || workspace?.type === 'SERVICE_DESK' ? workspace.type : null;
  const showPortalTab = portalType && caps?.canConfigureWorkspace;
  const goToSettingsTab = (tab: SettingsTab) => {
    if (!workspaceId) {
      setSearchParams({ tab }, { replace: true });
      return;
    }
    navigate(`/workspaces/${workspaceId}/settings?tab=${tab}`, { replace: true });
  };

  useEffect(() => {
    if (rawTab === 'forms' && workspaceId) {
      navigate(`/workspaces/${workspaceId}/forms`, { replace: true });
      return;
    }
    // Normalize legacy /settings/defaults → ?tab=defaults (same page chrome)
    if (onDefaultsPath && workspaceId) {
      navigate(`/workspaces/${workspaceId}/settings?tab=defaults`, { replace: true });
      return;
    }
    if (!onDefaultsPath && rawTab && !VALID_SETTINGS_TABS.has(rawTab) && rawTab !== 'portal') {
      setSearchParams({ tab: 'access' }, { replace: true });
    }
  }, [rawTab, setSearchParams, onDefaultsPath, workspaceId, navigate]);

  useEffect(() => {
    // Portal tab → URL-owned configuration shell (NG-796-P2)
    if (rawTab !== 'portal' || !workspaceId || !portalType) return;
    const kind = portalType === 'DOCUMENTATION' ? 'wiki' : 'support';
    const section = portalType === 'DOCUMENTATION' ? 'published-content' : 'overview';
    navigate(`/workspaces/${workspaceId}/settings/configuration/${kind}/${section}`, { replace: true });
  }, [rawTab, workspaceId, portalType, navigate]);

  useEffect(() => {
    if (workspaceId) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (workspace?.visibility === 'OPEN' || workspace?.visibility === 'PRIVATE') {
      setVisibilityDraft(workspace.visibility);
    }
  }, [workspace?.id, workspace?.visibility]);

  const authHeaders = useCallback((): HeadersInit => {
    const token = localStorage.getItem('token');
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }, []);

  const refetchSchemes = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const headers = authHeaders();
      const schemesRes = await fetch(`${base}/api/workspaces/${workspaceId}/schemes`, { headers });
      if (schemesRes.ok) {
        const data = await schemesRes.json();
        setSchemes(data);

        if (data.screenScheme?.id) {
          const screenSchemeRes = await fetch(
            `${base}/api/workspace-settings/screen-schemes/${data.screenScheme.id}`,
            { headers },
          );
          if (screenSchemeRes.ok) {
            setScreenSchemeDetails(await screenSchemeRes.json());
          }
        }
      }
    } catch (error) {
      console.error('Failed to refetch schemes:', error);
    }
  }, [workspaceId, authHeaders, base]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const headers = authHeaders();

      const capRes = await fetch(`${base}/api/workspaces/${workspaceId}/capabilities`, {
        headers,
        credentials: 'include',
      });
      let capJson: WorkspaceCaps | null = null;
      if (capRes.ok) {
        capJson = (await capRes.json()) as WorkspaceCaps;
        setCaps(capJson);
      } else {
        setCaps({
          canAccessWorkspaceSettings: false,
          canConfigureWorkspace: false,
          canManageBoards: false,
        });
      }

      if (!capJson?.canAccessWorkspaceSettings) {
        setWorkspace(null);
        setSchemes(null);
        setScreenSchemeDetails(null);
        return;
      }

      const workspaceRes = await fetch(`${base}/api/workspaces/${workspaceId}`, {
        headers,
      });
      if (workspaceRes.ok) {
        const ws = await workspaceRes.json();
        setWorkspace(ws);
      }

      await refetchSchemes();
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fieldSchemeEntity = schemes?.fieldScheme || schemes?.screenScheme?.fieldScheme;
  const fieldSchemeCapability = fieldSchemeEntity as ConfigEditCapability | undefined;
  const fieldSchemeId = fieldSchemeEntity?.id as string | undefined;
  const workspaceFieldSchemeId =
    schemes?.screenScheme?.fieldSchemeId || schemes?.screenScheme?.fieldScheme?.id || fieldSchemeId;

  const activityTypeSchemeEntity =
    schemes?.activityTypeScheme || schemes?.screenScheme?.activityTypeScheme;
  const activityTypeSchemeCapability = activityTypeSchemeEntity as ConfigEditCapability | undefined;
  const activityTypeSchemeId = activityTypeSchemeEntity?.id as string | undefined;

  const activityFlowSchemaEntity = schemes?.activityFlowSchema;
  const activityFlowSchemaCapability = activityFlowSchemaEntity as ConfigEditCapability | undefined;
  const activityFlowSchemaId = activityFlowSchemaEntity?.id as string | undefined;

  const screenSchemeEntity = schemes?.screenScheme;
  const screenSchemeCapability = screenSchemeEntity as ConfigEditCapability | undefined;
  const screenSchemeId = screenSchemeEntity?.id as string | undefined;

  const screenCapabilityById = useMemo(() => {
    const map = new Map<string, ConfigEditCapability>();
    for (const assignment of schemes?.screenScheme?.assignments || []) {
      const screen = assignment?.screen;
      if (screen?.id) {
        map.set(screen.id, screen as ConfigEditCapability);
      }
    }
    return map;
  }, [schemes]);

  const renderConfigEditPencil = (
    cap: ConfigEditCapability | undefined,
    kind: ConfigEditKind,
    resourceName: string,
    onEdit: () => void,
  ) => {
    // Member/Guest: hide pencils entirely (Q570.4). Owner/Manager/Admin use CONFIGURE_WORKSPACE.
    if (!caps?.canConfigureWorkspace) return null;
    if (!cap || !shouldShowConfigEditPencil(cap)) return null;
    const disabled = isConfigEditPencilDisabled(cap);
    const ariaLabel = `Edit ${kind} ${resourceName}`;
    return (
      <ActionIconButton
        icon={Pencil}
        onClick={onEdit}
        title={configEditPencilTooltip(cap, kind)}
        ariaLabel={ariaLabel}
        disabled={disabled}
        size={14}
      />
    );
  };

  const saveVisibility = async () => {
    if (!workspaceId || !workspace || !caps?.canConfigureWorkspace) return;
    if (visibilityDraft === workspace.visibility) return;
    setVisibilitySaving(true);
    setVisibilityMsg('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${base}/api/workspaces/${workspaceId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ visibility: visibilityDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVisibilityMsg(typeof data?.message === 'string' ? data.message : 'Could not update visibility');
        return;
      }
      setWorkspace((prev: any) => (prev ? { ...prev, visibility: visibilityDraft } : prev));
      setVisibilityMsg('Visibility saved.');
    } catch {
      setVisibilityMsg('Network error. Try again.');
    } finally {
      setVisibilitySaving(false);
    }
  };

  const renderIcon = (iconName: string | null | undefined, color?: string | null) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    if (!IconComponent) return <span>{iconName}</span>;
    return <IconComponent size={16} style={{ color: color || 'currentColor' }} />;
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={{ textAlign: 'center', padding: 40, color: '#667085' }}>
          Loading workspace settings...
        </div>
      </div>
    );
  }

  if (caps && !caps.canAccessWorkspaceSettings && workspaceId) {
    return (
      <div style={containerStyle}>
        <h2 style={settingsPageTitleStyle}>Workspace settings</h2>
        <p style={{ fontSize: 14, color: '#667085', maxWidth: 520, lineHeight: 1.55 }}>
          Settings are available to workspace members, managers, and the owner. Guest access does not include this page.
        </p>
        <Link
          to={`/workspaces/${workspaceId}/activities`}
          style={{ display: 'inline-block', marginTop: 16, fontSize: 14, fontWeight: 600, color: '#111827' }}
        >
          Back to activities
        </Link>
      </div>
    );
  }

  const settingsReadOnly = caps ? !caps.canConfigureWorkspace : true;
  const isDisabled = schemes?.hasActivities || false;

  // Check if workspace is configured (has all required schemes)
  const isConfigured = schemes?.screenScheme && schemes?.activityTypeScheme && schemes?.fieldScheme;

  return (
    <div style={containerStyle}>
      <SettingsHeader title={(workspace?.name || 'Workspace') + ' - Settings'}
        extra={workspaceId && !portalType && caps?.canConfigureWorkspace && <Link to={`/workspaces/${workspaceId}/settings/portals`}>Manage portals</Link>}
        description={activeTab === 'portal' ? 'Set up your site, preview the visitor experience and manage access.' : 'Manage members, workspace visibility, permissions and configuration.'}>
          <SegmentedTabs<SettingsTab>
            aria-label="Workspace settings"
            value={activeTab}
            onChange={goToSettingsTab}
            showIcons={false}
            items={[
              { value: 'access', label: 'Access' },
              { value: 'permissions', label: 'Permissions' },
              { value: 'schemes', label: 'Schemes' },
              { value: 'products-services', label: 'Products & Services' },
              { value: 'notifications', label: 'Notifications' },
              { value: 'defaults', label: 'Defaults' },
              ...(showPortalTab ? [{ value: 'portal' as const, label: portalType === 'DOCUMENTATION' ? 'Documentation' : 'Service Management' }] : []),
            ]}
          />
      </SettingsHeader>

      {caps?.canAccessWorkspaceSettings && settingsReadOnly ? (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            background: '#F9FAFB',
            border: '1px solid #EAECF0',
            borderRadius: 8,
            fontSize: 13,
            color: '#475467',
          }}
        >
          View only. Ask an owner or manager for <strong>Configure workspace</strong> if you need to change members,
          visibility, the permission matrix, notification matrix, or schemes.
        </div>
      ) : null}

      <div style={{ marginTop: 12 }}>
      {activeTab === 'portal' && (showPortalTab && renderPortal ? renderPortal(portalType) : <p role="status">{portalType ? 'Ask an owner for Configure workspace permission to manage this portal.' : 'This workspace has no dedicated portal tab. Open Manage portals from workspace settings.'}</p>)}
      {activeTab === 'access' && workspaceId ? (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 20,
            alignItems: 'flex-start',
            marginBottom: 20,
          }}
        >
          <div style={{ flex: '2 1 420px', minWidth: 0 }}>
            <div style={{ ...sectionStyle, marginBottom: 0 }}>
              <WorkspaceMembersPanel
                workspaceId={workspaceId}
                lifecycleStatus={workspace?.lifecycleStatus}
                readOnly={settingsReadOnly}
                workspaceVisibility={workspace?.visibility}
              />
            </div>
          </div>
          {workspace ? (
            <div style={{ flex: '1 1 300px', minWidth: 260 }}>
              <div style={{ ...sectionStyle, marginBottom: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <h3 style={{ ...sectionTitleStyle, margin: 0 }}>Visibility</h3>
                  {workspace.lifecycleStatus !== 'ARCHIVED' ? (
                    <ActionButton
                      text={visibilitySaving ? 'Saving…' : 'Save visibility'}
                      color="black"
                      enabled={
                        !settingsReadOnly && !visibilitySaving && visibilityDraft !== workspace.visibility
                      }
                      onClick={() => void saveVisibility()}
                    />
                  ) : null}
                </div>
                <p style={{ fontSize: 13, color: '#667085', marginBottom: 16, lineHeight: 1.5 }}>
                  Open workspaces appear in discovery for any signed-in user. Private workspaces only appear for members and
                  instance administrators. Changing Open to Private removes the workspace from other users' lists until they are invited.
                </p>
                {workspace.lifecycleStatus === 'ARCHIVED' ? (
                  <p style={{ fontSize: 14, color: '#475467' }}>This workspace is archived; visibility cannot be changed here.</p>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 14,
                          cursor: settingsReadOnly ? 'default' : 'pointer',
                          opacity: settingsReadOnly ? 0.7 : 1,
                        }}
                      >
                        <input
                          type="radio"
                          name="ws-visibility"
                          checked={visibilityDraft === 'OPEN'}
                          disabled={settingsReadOnly}
                          onChange={() => setVisibilityDraft('OPEN')}
                        />
                        Open (discoverable by signed-in users)
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 14,
                          cursor: settingsReadOnly ? 'default' : 'pointer',
                          opacity: settingsReadOnly ? 0.7 : 1,
                        }}
                      >
                        <input
                          type="radio"
                          name="ws-visibility"
                          checked={visibilityDraft === 'PRIVATE'}
                          disabled={settingsReadOnly}
                          onChange={() => setVisibilityDraft('PRIVATE')}
                        />
                        Private (members and admins only in lists)
                      </label>
                    </div>
                    {visibilityDraft === 'PRIVATE' && workspace.visibility === 'OPEN' ? (
                      <div style={{ ...warningBoxStyle, marginBottom: 12 }}>
                        <AlertCircle size={18} />
                        <span>Users who only had implicit access will lose discovery until they are added as members.</span>
                      </div>
                    ) : null}
                    {visibilityMsg ? (
                      <span style={{ fontSize: 13, color: '#475467', display: 'block', marginTop: 8 }}>{visibilityMsg}</span>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {activeTab === 'schemes' ? (
        <>
      {/* Show empty state if not configured */}
      {!isConfigured && !showWizard && (
        <div>
          <div style={emptyStateStyle}>
            <Settings size={48} color="#D0D5DD" />
            <h3 style={emptyStateTitleStyle}>Your workspace needs configuration</h3>
            <p style={emptyStateTextStyle}>
              Configure your workspace to get started. Select the schemes for activity types, screens, fields, and flows.
            </p>
            <ActionButton
              text="Start configuration"
              icon={Settings}
              color="black"
              enabled={!settingsReadOnly}
              onClick={() => {
                if (!settingsReadOnly) setShowWizard(true);
              }}
            />
          </div>
          
          {/* Show scheme placeholders */}
          <div style={sectionStyle}>
            <h3 style={sectionTitleStyle}>Configuration Template</h3>
            
            {/* Activity Screen Scheme Placeholder */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Activity Screen Scheme</label>
              <div style={placeholderStyle}>Pending to configure</div>
            </div>

            {/* Activity Type Scheme Placeholder */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Activity Type Scheme</label>
              <div style={placeholderStyle}>Pending to configure</div>
            </div>

            {/* Activity Field Scheme Placeholder */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Activity Field Scheme</label>
              <div style={placeholderStyle}>Pending to configure</div>
            </div>

            {/* Activity Flow Scheme Placeholder */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Activity Flow Scheme</label>
              <div style={placeholderStyle}>Pending to configure</div>
            </div>
          </div>
        </div>
      )}

      {/* Activity Schemes — only when configured */}
      {isConfigured && (
        <div style={sectionStyle}>
          <div style={{ marginBottom: 8 }}>
            <h3 style={{ ...sectionTitleStyle, marginBottom: 0 }}>Activity Schemes</h3>
          </div>

        {/* 1. Activity Type Scheme */}
        {schemes?.screenScheme && (
          <div style={readOnlyFieldStyle}>
            <label style={labelStyle}>1. Activity Type Scheme</label>
            <div style={{ ...readOnlyValueStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>
                {schemes?.screenScheme?.activityTypeScheme?.name ||
                  schemes?.activityTypeScheme?.name ||
                  'Not configured'}
              </span>
              {activityTypeSchemeId &&
                renderConfigEditPencil(
                  activityTypeSchemeCapability,
                  'activityTypeScheme',
                  String(activityTypeSchemeEntity?.name || 'Activity type scheme'),
                  () => setTypeSchemeModalOpen(true),
                )}
            </div>
            <div style={helpTextStyle}>
              Shows the hierarchy of activity types organized by levels
            </div>
            
            {(schemes?.activityTypeScheme || schemes?.screenScheme?.activityTypeScheme) && (
              <div style={detailsBoxStyle}>
                <div style={{ fontWeight: 500, marginBottom: 12, fontSize: 13 }}>Hierarchy:</div>
                {(schemes?.screenScheme?.activityTypeScheme?.levels || schemes?.activityTypeScheme?.levels || [])
                  .sort((a: any, b: any) => b.level - a.level) // Sort highest to lowest
                  .map((level: any) => (
                  <div key={level.id} style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 500, color: '#667085', marginBottom: 4 }}>
                      Level {level.level}:
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {level.assignments?.map((assignment: any) => (
                        <div key={assignment.id} style={typeBadgeStyle}>
                          {renderIcon(assignment.type.icon, assignment.type.color)}
                          <span>{assignment.type.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. Activity Flow Schema */}
        {schemes?.activityFlowSchema && (
          <div style={readOnlyFieldStyle}>
            <label style={labelStyle}>2. Activity Flow Schema</label>
            <div style={{ ...readOnlyValueStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{schemes?.activityFlowSchema?.name || 'Not configured'}</span>
              {activityFlowSchemaId &&
                renderConfigEditPencil(
                  activityFlowSchemaCapability,
                  'activityFlowSchema',
                  String(activityFlowSchemaEntity?.name || 'Activity flow schema'),
                  () => setFlowSchemaModalOpen(true),
                )}
            </div>
            <div style={helpTextStyle}>
              Workflow configuration for activity types
            </div>
            
            {schemes?.activityFlowSchema?.assignments && (
              <div style={detailsBoxStyle}>
                <div style={{ fontWeight: 500, marginBottom: 12, fontSize: 13 }}>Type → Flow Mappings:</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(schemes?.activityFlowSchema?.assignments || []).map((assignment: any) => (
                    <div key={assignment.id} style={{ fontSize: 12, color: '#344054', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {renderIcon(assignment.activityType?.icon, assignment.activityType?.color)}
                        <span style={{ fontWeight: 500 }}>{assignment.activityType?.name}</span>
                      </div>
                      <span style={{ color: '#667085' }}>→</span>
                      <span>{assignment.flow?.name || assignment.activityFlow?.name} v{assignment.flow?.latestPublishedVersionNumber || assignment.activityFlow?.latestPublishedVersionNumber}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Activity Field Scheme */}
        {schemes?.screenScheme && (
          <div style={readOnlyFieldStyle}>
            <label style={labelStyle}>3. Activity Field Scheme</label>
            <div style={{ ...readOnlyValueStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{schemes?.screenScheme?.fieldScheme?.name || schemes?.fieldScheme?.name || 'Not configured'}</span>
              {fieldSchemeId &&
                renderConfigEditPencil(
                  fieldSchemeCapability,
                  'fieldScheme',
                  String(fieldSchemeEntity?.name || 'Field scheme'),
                  () => setFieldSchemeModalOpen(true),
                )}
            </div>
            <div style={helpTextStyle}>
              Fields available for activities in this workspace
            </div>
            
            {(schemes?.fieldScheme || schemes?.screenScheme?.fieldScheme) && (
              <div style={detailsBoxStyle}>
                <div style={{ fontWeight: 500, marginBottom: 12, fontSize: 13 }}>Fields:</div>
                {(schemes?.screenScheme?.fieldScheme?.fields || schemes?.fieldScheme?.fields || []) && (() => {
                  const fields = (schemes?.screenScheme?.fieldScheme?.fields || schemes?.fieldScheme?.fields || []).map((sf: any) => sf.field || sf);
                  // Distribute fields across 3 columns
                  const columns: any[][] = [[], [], []];
                  fields.forEach((field: any, index: number) => {
                    columns[index % 3].push(field);
                  });
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                      {columns.map((column, columnIndex) => (
                        <div key={columnIndex} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {column.map((field: any) => (
                            <div key={field.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#344054' }}>
                              <span>• {field.name}</span>
                              {field.isSystem && (
                                <span style={{ fontSize: 10, color: '#10B981', background: '#F0FDF4', padding: '2px 6px', borderRadius: 3 }}>
                                  SYSTEM
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* 4. Activity Screen Scheme */}
        {schemes?.screenScheme && (
          <div style={readOnlyFieldStyle}>
            <label style={labelStyle}>4. Activity Screen Scheme</label>
            <div style={{ ...readOnlyValueStyle, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>{schemes?.screenScheme?.name || 'Not configured'}</span>
              {screenSchemeId &&
                renderConfigEditPencil(
                  screenSchemeCapability,
                  'screenScheme',
                  String(screenSchemeEntity?.name || 'Screen scheme'),
                  () => setScreenSchemeModalOpen(true),
                )}
            </div>
            <div style={helpTextStyle}>
              Defines which screen (form) is used for each activity type
            </div>
            
            {screenSchemeDetails?.assignments && (
              <div style={detailsBoxStyle}>
                <div style={{ fontWeight: 500, marginBottom: 12, fontSize: 13 }}>Type → Screen Mappings:</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(screenSchemeDetails?.assignments || []).map((assignment: any) => {
                    // Extract fields from nested structure (fields[].field)
                    const screenFields = assignment.screen?.fields?.map((item: any) => item.field || item) || [];
                    // Distribute fields across 3 columns
                    const columns: any[][] = [[], [], []];
                    screenFields.forEach((field: any, index: number) => {
                      columns[index % 3].push(field);
                    });
                    return (
                      <div key={assignment.id} style={{ padding: 12, background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 6 }}>
                        <div style={{ fontSize: 12, color: '#344054', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {renderIcon(assignment.activityType?.icon, assignment.activityType?.color)}
                            <span style={{ fontWeight: 500 }}>{assignment.activityType?.name}</span>
                          </div>
                          <span style={{ color: '#667085' }}>→</span>
                          <span style={{ fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            {assignment.screen?.name}
                            {assignment.screen?.id &&
                              renderConfigEditPencil(
                                screenCapabilityById.get(assignment.screen.id),
                                'screen',
                                String(assignment.screen?.name || 'Screen'),
                                () => setScreenModalScreenId(assignment.screen.id),
                              )}
                          </span>
                        </div>
                        
                        {/* Fields preview in 3 columns */}
                        {screenFields.length > 0 && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginTop: 8 }}>
                            {columns.map((column, columnIndex) => (
                              <div key={columnIndex} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {column.map((field: any) => (
                                  <div key={field.id} style={{ fontSize: 11, color: '#667085' }}>
                                    • {field.name}
                                    {field.isSystem && (
                                      <span style={{ fontSize: 9, color: '#10B981', background: '#F0FDF4', padding: '1px 4px', borderRadius: 2, marginLeft: 4 }}>
                                        SYS
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

      </div>
      )}
        </>
      ) : null}

      {activeTab === 'permissions' ? (
        <div style={sectionStyle}>
          <h3 style={{ ...sectionTitleStyle, marginBottom: 8 }}>RBAC matrix configuration</h3>
          {workspaceId ? (
            <PermissionMatrix workspaceId={workspaceId} readOnly={settingsReadOnly} />
          ) : null}
        </div>
      ) : null}

      {activeTab === 'products-services' && workspaceId ? (
        <div style={sectionStyle}>
          <h3 style={{ ...sectionTitleStyle, marginBottom: 8 }}>Products & Services</h3>
          <>
          {portalType==='SERVICE_DESK'&&!settingsReadOnly&&<WorkspaceOrganisations key={workspaceId} workspaceId={workspaceId}/>}
          <WorkspaceCatalogueSettingsPanel workspaceId={workspaceId} readOnly={settingsReadOnly} /></>
        </div>
      ) : null}

      {activeTab === 'notifications' ? (
        <div style={sectionStyle}>
          <h3 style={{ ...sectionTitleStyle, marginBottom: 8 }}>Notification role matrix</h3>
          <p style={{ fontSize: 13, color: '#667085', marginBottom: 16, lineHeight: 1.55, maxWidth: 720 }}>
            Choose which workspace roles may receive additive email for collaboration events. Primary recipients (for
            example assignee) are not removed when a role column is off.
          </p>
          {workspaceId ? <WorkspaceNotificationMatrix workspaceId={workspaceId} readOnly={settingsReadOnly} /> : null}
        </div>
      ) : null}

      {activeTab === 'defaults' && workspaceId ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={sectionStyle}>
            <h3 style={{ ...sectionTitleStyle, marginBottom: 8 }}>Priority Defaults</h3>
            <p style={{ fontSize: 13, color: '#667085', marginBottom: 16, lineHeight: 1.55, maxWidth: 720 }}>
              Customize Priority options for this workspace. New activities use the default priority when none is
              selected.
            </p>
            <WorkspacePriorityDefaults workspaceId={workspaceId} readOnly={settingsReadOnly} />
          </div>
          <div style={sectionStyle}>
            <h3 style={{ ...sectionTitleStyle, marginBottom: 8 }}>Estimation Defaults</h3>
            <p style={{ fontSize: 13, color: '#667085', marginBottom: 16, lineHeight: 1.55, maxWidth: 720 }}>
              Set how effort is initialized at each activity hierarchy level.
            </p>
            <WorkspaceEstimationDefaults workspaceId={workspaceId} readOnly={settingsReadOnly} />
          </div>
        </div>
      ) : null}
      </div>

      {workspaceId && fieldSchemeModalOpen && fieldSchemeId && fieldSchemeCapability && (
        <ContextualFieldSchemeEditModal
          isOpen={fieldSchemeModalOpen}
          workspaceId={workspaceId}
          schemeId={fieldSchemeId}
          capability={fieldSchemeCapability}
          onClose={() => setFieldSchemeModalOpen(false)}
          onSaved={refetchSchemes}
        />
      )}

      {workspaceId && screenModalScreenId && (
        <ContextualScreenEditModal
          isOpen={Boolean(screenModalScreenId)}
          workspaceId={workspaceId}
          screenId={screenModalScreenId}
          fieldSchemeId={workspaceFieldSchemeId}
          capability={screenCapabilityById.get(screenModalScreenId) || { canEdit: false }}
          onClose={() => setScreenModalScreenId(null)}
          onSaved={refetchSchemes}
        />
      )}

      {workspaceId && typeSchemeModalOpen && activityTypeSchemeId && activityTypeSchemeCapability && (
        <ContextualTypeSchemeEditModal
          isOpen={typeSchemeModalOpen}
          workspaceId={workspaceId}
          schemeId={activityTypeSchemeId}
          capability={activityTypeSchemeCapability}
          onClose={() => setTypeSchemeModalOpen(false)}
          onSaved={refetchSchemes}
        />
      )}

      {workspaceId && flowSchemaModalOpen && activityFlowSchemaId && activityFlowSchemaCapability && (
        <ContextualFlowSchemeEditModal
          isOpen={flowSchemaModalOpen}
          workspaceId={workspaceId}
          schemaId={activityFlowSchemaId}
          capability={activityFlowSchemaCapability}
          onClose={() => setFlowSchemaModalOpen(false)}
          onSaved={refetchSchemes}
        />
      )}

      {workspaceId && screenSchemeModalOpen && screenSchemeId && screenSchemeCapability && (
        <ContextualScreenSchemeEditModal
          isOpen={screenSchemeModalOpen}
          workspaceId={workspaceId}
          schemeId={screenSchemeId}
          typeSchemeId={activityTypeSchemeId}
          capability={screenSchemeCapability}
          onClose={() => setScreenSchemeModalOpen(false)}
          onSaved={refetchSchemes}
        />
      )}

      {showWizard && caps?.canConfigureWorkspace && (
        <WorkspaceSettingsWizard
          workspaceId={workspaceId!}
          initialConfiguration={
            schemes
              ? {
                  activityTypeSchemeId: schemes.screenScheme?.activityTypeSchemeId || schemes.activityTypeScheme?.id,
                  activityFlowSchemaId: schemes.activityFlowSchema?.id,
                  fieldSchemeId: schemes.screenScheme?.fieldSchemeId || schemes.fieldScheme?.id,
                  screenSchemeId: schemes.screenScheme?.id,
                }
              : undefined
          }
          onClose={() => {
            setShowWizard(false);
            fetchData();
          }}
        />
      )}
    </div>
  );
}

/** Fluid shell — match Workspaces discovery gutters (padding 20); no artificial maxWidth. */
const containerStyle: React.CSSProperties = { padding: 20 };
const sectionStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 8, padding: 24 };
const sectionTitleStyle: React.CSSProperties = { fontSize: 18, fontWeight: 600, marginBottom: 20, color: '#111827' };
const warningBoxStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 12, background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: 6, fontSize: 13, color: '#92400E', marginBottom: 20 };
const fieldStyle: React.CSSProperties = { marginBottom: 20 };
const readOnlyFieldStyle: React.CSSProperties = { marginBottom: 20, paddingTop: 20, borderTop: '1px solid #EAECF0' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 };
const helpTextStyle: React.CSSProperties = { fontSize: 12, color: '#667085', marginTop: 4 };
const readOnlyValueStyle: React.CSSProperties = { padding: '8px 12px', background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, color: '#111827', fontWeight: 500 };
const detailsBoxStyle: React.CSSProperties = { marginTop: 12, padding: 12, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 6 };
const typeBadgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: 'var(--ng-surface-panel, #fff)', border: '1px solid #EAECF0', borderRadius: 4, fontSize: 12 };

const emptyStateStyle: React.CSSProperties = {
  background: 'var(--ng-surface-panel, #fff)',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 60,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center'
};

const emptyStateTitleStyle: React.CSSProperties = {
  fontSize: 18,
  fontWeight: 600,
  color: '#111827',
  margin: '20px 0 8px 0'
};

const emptyStateTextStyle: React.CSSProperties = {
  fontSize: 14,
  color: '#667085',
  marginBottom: 24,
  maxWidth: 400
};

const placeholderStyle: React.CSSProperties = {
  padding: '8px 12px',
  background: '#F9FAFB',
  border: '1px dashed #D0D5DD',
  borderRadius: 6,
  fontSize: 14,
  color: '#98A2B3',
  fontStyle: 'italic'
};

// Add CSS animation for spinner
const style = document.createElement('style');
style.textContent = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
`;
document.head.appendChild(style);

