import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, Settings } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import WorkspaceSettingsWizard from '../components/WorkspaceSettingsWizard/WorkspaceSettingsWizard';
import WorkspaceMembersPanel from '../components/membership/WorkspaceMembersPanel';
import ActionToggleButton from '../../../shared/components/ActionToggleButton';
import ActionButton from '../../../shared/components/ActionButton';

const VALID_SETTINGS_TABS = new Set(['access', 'schemes', 'permissions']);
type SettingsTab = 'access' | 'schemes' | 'permissions';

type WorkspaceSchemes = {
  screenScheme: any;
  activityTypeScheme: any;
  fieldScheme: any;
  activityFlowSchema: any;
  hasActivities: boolean;
};

export default function WorkspaceSettings() {
  const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: SettingsTab =
    rawTab && VALID_SETTINGS_TABS.has(rawTab) ? (rawTab as SettingsTab) : 'access';
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<any>(null);
  const [schemes, setSchemes] = useState<WorkspaceSchemes | null>(null);
  const [screenSchemeDetails, setScreenSchemeDetails] = useState<any>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [visibilityDraft, setVisibilityDraft] = useState<'OPEN' | 'PRIVATE'>('OPEN');
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [visibilityMsg, setVisibilityMsg] = useState('');

  useEffect(() => {
    if (rawTab && !VALID_SETTINGS_TABS.has(rawTab)) {
      setSearchParams({ tab: 'access' }, { replace: true });
    }
  }, [rawTab, setSearchParams]);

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

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');

      const workspaceRes = await fetch(`${base}/api/workspaces/${workspaceId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (workspaceRes.ok) {
        const ws = await workspaceRes.json();
        setWorkspace(ws);
      }

      const schemesRes = await fetch(`${base}/api/workspaces/${workspaceId}/schemes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (schemesRes.ok) {
        const data = await schemesRes.json();
        setSchemes(data);

        if (data.screenScheme?.id) {
          const screenSchemeRes = await fetch(`${base}/api/workspace-settings/screen-schemes/${data.screenScheme.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (screenSchemeRes.ok) {
            setScreenSchemeDetails(await screenSchemeRes.json());
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveVisibility = async () => {
    if (!workspaceId || !workspace) return;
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

  const isDisabled = schemes?.hasActivities || false;
  
  // Check if workspace is configured (has all required schemes)
  const isConfigured = schemes?.screenScheme && schemes?.activityTypeScheme && schemes?.fieldScheme;

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={headerTitleStyle}>
          <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>{workspace?.name} - Settings</h2>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
          marginBottom: 0,
          paddingBottom: 12,
          borderBottom: '1px solid #EAECF0',
        }}
      >
        <ActionToggleButton
          text="Access"
          selected={activeTab === 'access'}
          onClick={() => setSearchParams({ tab: 'access' }, { replace: true })}
        />
        <ActionToggleButton
          text="Schemes"
          selected={activeTab === 'schemes'}
          onClick={() => setSearchParams({ tab: 'schemes' }, { replace: true })}
        />
        <ActionToggleButton
          text="Permissions"
          selected={activeTab === 'permissions'}
          onClick={() => setSearchParams({ tab: 'permissions' }, { replace: true })}
        />
      </div>

      <div style={{ marginTop: 20 }}>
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
              <WorkspaceMembersPanel workspaceId={workspaceId} lifecycleStatus={workspace?.lifecycleStatus} />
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
                      enabled={!visibilitySaving && visibilityDraft !== workspace.visibility}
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
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="ws-visibility"
                          checked={visibilityDraft === 'OPEN'}
                          onChange={() => setVisibilityDraft('OPEN')}
                        />
                        Open (discoverable by signed-in users)
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
                        <input
                          type="radio"
                          name="ws-visibility"
                          checked={visibilityDraft === 'PRIVATE'}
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
              onClick={() => setShowWizard(true)}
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
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 8,
            }}
          >
            <h3 style={{ ...sectionTitleStyle, marginBottom: 0 }}>Activity Schemes</h3>
            <ActionButton
              text="Configure"
              icon={Settings}
              color="black"
              enabled={!isDisabled}
              title={isDisabled ? 'Cannot change settings for workspace with existing activities' : 'Configure workspace'}
              onClick={() => setShowWizard(true)}
            />
          </div>

        {isDisabled && (
          <div style={warningBoxStyle}>
            <AlertCircle size={16} />
            <span>
              Cannot change schemes for workspace with existing activities. Coming soon.
            </span>
          </div>
        )}


        {/* 1. Activity Type Scheme */}
        {schemes?.screenScheme && (
          <div style={readOnlyFieldStyle}>
            <label style={labelStyle}>1. Activity Type Scheme</label>
            <div style={readOnlyValueStyle}>
              {schemes?.screenScheme?.activityTypeScheme?.name || schemes?.activityTypeScheme?.name || 'Not configured'}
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
            <div style={readOnlyValueStyle}>
              {schemes?.activityFlowSchema?.name || 'Not configured'}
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
            <div style={readOnlyValueStyle}>
              {schemes?.screenScheme?.fieldScheme?.name || schemes?.fieldScheme?.name || 'Not configured'}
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
            <div style={readOnlyValueStyle}>
              {schemes?.screenScheme?.name || 'Not configured'}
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
                      <div key={assignment.id} style={{ padding: 12, background: '#fff', border: '1px solid #EAECF0', borderRadius: 6 }}>
                        <div style={{ fontSize: 12, color: '#344054', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {renderIcon(assignment.activityType?.icon, assignment.activityType?.color)}
                            <span style={{ fontWeight: 500 }}>{assignment.activityType?.name}</span>
                          </div>
                          <span style={{ color: '#667085' }}>→</span>
                          <span style={{ fontWeight: 500 }}>{assignment.screen?.name}</span>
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
          <p style={{ fontSize: 14, color: '#667085', margin: 0 }}>
            Matrix controls will be added in a later release.
          </p>
        </div>
      ) : null}
      </div>

      {showWizard && (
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

const containerStyle: React.CSSProperties = { padding: '24px 32px', maxWidth: 1200 };
const headerStyle: React.CSSProperties = { marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12 };
const headerTitleStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' };
const sectionStyle: React.CSSProperties = { background: '#fff', border: '1px solid #EAECF0', borderRadius: 8, padding: 24 };
const sectionTitleStyle: React.CSSProperties = { fontSize: 18, fontWeight: 600, marginBottom: 20, color: '#111827' };
const warningBoxStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 12, background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: 6, fontSize: 13, color: '#92400E', marginBottom: 20 };
const fieldStyle: React.CSSProperties = { marginBottom: 20 };
const readOnlyFieldStyle: React.CSSProperties = { marginBottom: 20, paddingTop: 20, borderTop: '1px solid #EAECF0' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 500, color: '#344054', marginBottom: 6 };
const helpTextStyle: React.CSSProperties = { fontSize: 12, color: '#667085', marginTop: 4 };
const readOnlyValueStyle: React.CSSProperties = { padding: '8px 12px', background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, color: '#111827', fontWeight: 500 };
const detailsBoxStyle: React.CSSProperties = { marginTop: 12, padding: 12, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 6 };
const typeBadgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', background: '#fff', border: '1px solid #EAECF0', borderRadius: 4, fontSize: 12 };

const emptyStateStyle: React.CSSProperties = {
  background: '#fff',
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

