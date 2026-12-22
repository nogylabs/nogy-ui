import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import {
  errorMessage,
  portalRequest,
  type Portal,
  type PortalType,
  typeLabel,
} from '../api/management';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

function defaultSection(type: PortalType): string {
  return type === 'SERVICE_DESK' ? 'general' : 'general';
}

function kindFor(type: PortalType): 'wiki' | 'support' {
  return type === 'DOCUMENTATION' ? 'wiki' : 'support';
}

function sectionPath(workspacePath: string, portal: Portal, section?: string): string {
  const kind = kindFor(portal.type);
  const sec = section || defaultSection(portal.type);
  return `${workspacePath}/settings/configuration/${kind}/${sec}?portal=${portal.id}`;
}

export default function PortalConfigurationHub({ scope: requestedScope }: { scope?: PortalType }) {
  const { workspaceId, workspacePath } = useWorkspaceRouteIds();
  const [searchParams] = useSearchParams();
  const portalQuery = searchParams.get('portal');
  const base = `/api/workspaces/${workspaceId}/portals`;
  const [scope,setScope]=useState<PortalType|undefined>(requestedScope);
  const [sites, setSites] = useState<Portal[] | null>(null);
  const [message, setMessage] = useState('');
  const [load, setLoad] = useState(0);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setSites(null);
    portalRequest<{ portals: Portal[]; workspaceKey: string;workspaceType:string }>(base, 'GET', undefined, undefined, controller.signal)
      .then(({ portals, workspaceKey: key,workspaceType }) => {
        if (controller.signal.aborted) return;
        const workspaceScope=workspaceType==='SERVICE_DESK'||workspaceType==='DOCUMENTATION'?workspaceType:requestedScope;
        setScope(workspaceScope);
        const list = portals.filter((p) => !workspaceScope || p.type === workspaceScope);
        setSites(list);
        if (portalQuery && !list.some((p) => p.id === portalQuery)) {
          setMessage('Portal unavailable. Choose a site below.');
        } else {
          setMessage('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setMessage(errorMessage(e));
      });
    return () => controller.abort();
  }, [base, requestedScope, portalQuery, load, workspaceId]);

  if (!workspaceId) return null;
  if (!sites && !message) return <p>Loading portals…</p>;
  if (!sites && message) {
    return (
      <section className="portal-settings">
        <p role="status">{message}</p>
        <ActionButton text="Retry" onClick={() => setLoad((n) => n + 1)} />
      </section>
    );
  }

  const filtered = sites || [];
  if (filtered.length === 1 && (!portalQuery || portalQuery === filtered[0].id)) {
    return <Navigate to={sectionPath(workspacePath, filtered[0])} replace />;
  }

  return (
    <section className="portal-settings">
      <div className="site-heading">
        <div>
          <h2>{scope === 'SERVICE_DESK' ? 'Service Management' : scope ? 'Documentation' : 'Portal configuration'}</h2>
          <p className="portal-help">This workspace has one portal. Open its settings to edit the slug and publication.</p>
        </div>
      </div>
      {message && <p role="status">{message}</p>}
      {filtered.length === 0 && (
        <SettingsCardShell style={{ padding: 32 }}>
          <h3>Portal unavailable</h3>
          <p>The workspace portal is provisioned with the workspace. Refresh if it has not appeared yet.</p>
        </SettingsCardShell>
      )}
      {filtered.map((site) => (
        <SettingsCardShell key={site.id} style={{ padding: 20, marginBottom: 12 }}>
          <div className="site-heading">
            <div>
              <small>{typeLabel(site.type)}</small>
              <h3 style={{ margin: '4px 0' }}>{site.name}</h3>
            </div>
            <Link to={sectionPath(workspacePath, site)}>
              <ActionButton text="Open configuration" />
            </Link>
          </div>
          <p>
            <Link to={sectionPath(workspacePath, site)}>{defaultSection(site.type)}</Link>
          </p>
        </SettingsCardShell>
      ))}
    </section>
  );
}
