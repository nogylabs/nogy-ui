import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import {
  errorMessage,
  portalRequest,
  type Portal,
  type PortalType,
  typeLabel,
} from '../api/management';
import PortalSetupWizard from '../components/PortalSetupWizard';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

function defaultSection(type: PortalType): string {
  return type === 'DOCUMENTATION' ? 'published-content' : 'overview';
}

function kindFor(type: PortalType): 'wiki' | 'support' {
  return type === 'DOCUMENTATION' ? 'wiki' : 'support';
}

function sectionPath(workspaceId: string, portal: Portal, section?: string): string {
  const kind = kindFor(portal.type);
  const sec = section || defaultSection(portal.type);
  return `/workspaces/${workspaceId}/settings/configuration/${kind}/${sec}?portal=${portal.id}`;
}

export default function PortalConfigurationHub({ scope: requestedScope }: { scope?: PortalType }) {
  const { workspaceId } = useWorkspaceRouteIds();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const portalQuery = searchParams.get('portal');
  const base = `/api/workspaces/${workspaceId}/portals`;
  const [scope,setScope]=useState<PortalType|undefined>(requestedScope);
  const [sites, setSites] = useState<Portal[] | null>(null);
  const [workspaceKey, setWorkspaceKey] = useState('');
  const [message, setMessage] = useState('');
  const [load, setLoad] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!workspaceId) return;
    const controller = new AbortController();
    setSites(null);
    portalRequest<{ portals: Portal[]; workspaceKey: string;workspaceType:string }>(base, 'GET', undefined, undefined, controller.signal)
      .then(({ portals, workspaceKey: key,workspaceType }) => {
        if (controller.signal.aborted) return;
        setWorkspaceKey(portals.some((p) => p.publicKey === key) ? '' : key);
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
    return <Navigate to={sectionPath(workspaceId, filtered[0])} replace />;
  }

  return (
    <section className="portal-settings">
      <div className="site-heading">
        <div>
          <h2>{scope === 'SERVICE_DESK' ? 'Service Management' : scope ? 'Documentation' : 'Portal configuration'}</h2>
          <p className="portal-help">Choose a site to configure, or create a new portal.</p>
        </div>
        <ActionButton color="black" text="Create portal" onClick={() => setCreating(true)} />
      </div>
      {message && <p role="status">{message}</p>}
      {filtered.length === 0 && (
        <SettingsCardShell style={{ padding: 32 }}>
          <h3>Create your first site</h3>
          <p>Choose an audience, customise the home page and preview it. Saving creates a draft.</p>
        </SettingsCardShell>
      )}
      {filtered.map((site) => (
        <SettingsCardShell key={site.id} style={{ padding: 20, marginBottom: 12 }}>
          <div className="site-heading">
            <div>
              <small>{typeLabel(site.type)}</small>
              <h3 style={{ margin: '4px 0' }}>{site.name}</h3>
            </div>
            <ActionButton
              text="Open configuration"
              onClick={() => navigate(sectionPath(workspaceId, site))}
            />
          </div>
          <p>
            <Link to={sectionPath(workspaceId, site)}>{defaultSection(site.type)}</Link>
          </p>
        </SettingsCardShell>
      ))}
      {creating && (
        <PortalSetupWizard
          defaultKey={workspaceKey}
          base={base}
          scope={scope}
          close={() => {
            setCreating(false);
            setLoad((n) => n + 1);
          }}
          done={(p) => {
            setCreating(false);
            navigate(sectionPath(workspaceId, p));
          }}
        />
      )}
    </section>
  );
}
