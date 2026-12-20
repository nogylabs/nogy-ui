import SettingsHeader from '../../../shared/components/settings/SettingsHeader';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import {
  PortalRequestError,
  errorMessage,
  portalRequest,
  type Portal,
  type PortalType,
} from '../api/management';
import AddressDomainsSection from './sections/AddressDomainsSection';
import AppearanceSection from './sections/AppearanceSection';
import AudienceSection from './sections/AudienceSection';
import CustomerHomeSection from './sections/CustomerHomeSection';
import CustomersAccessSection from './sections/CustomersAccessSection';
import PublishedContentSection from './sections/PublishedContentSection';
import SupportOverviewSection from './sections/SupportOverviewSection';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';

const WIKI_SECTIONS = ['general', 'published-content'] as const;
const SUPPORT_SECTIONS = ['general', 'overview'] as const;

type WikiSection = (typeof WIKI_SECTIONS)[number];
type SupportSection = (typeof SUPPORT_SECTIONS)[number];

function isWikiKind(kind: string): kind is 'wiki' {
  return kind === 'wiki';
}
function isSupportKind(kind: string): kind is 'support' {
  return kind === 'support';
}

function expectedType(kind: 'wiki' | 'support'): PortalType {
  return kind === 'wiki' ? 'DOCUMENTATION' : 'SERVICE_DESK';
}

function defaultSection(kind: 'wiki' | 'support'): string {
  return 'general';
}

function sectionLabel(section: string): string {
  const map: Record<string, string> = {
    general: 'General',
    'published-content': 'Published content',
    audience: 'Audience',
    appearance: 'Appearance',
    'address-domains': 'Address & domains',
    'customers-access': 'Customers & access',
    'customer-home': 'Customer home',
    overview: 'Overview',
  };
  return map[section] || section;
}

export default function PortalConfigurationSection() {
  const { kind, section } = useParams();
  const { workspaceId } = useWorkspaceRouteIds();
  const { caps } = useWorkspaceCapabilities(workspaceId);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const portalId = searchParams.get('portal');
  const base = `/api/workspaces/${workspaceId}/portals`;

  const [sites, setSites] = useState<Portal[] | null>(null);
  const [message, setMessage] = useState('');
  const [load, setLoad] = useState(0);
  const [busy, setBusy] = useState(false);

  const kindOk = kind === 'wiki' || kind === 'support';
  const sectionOk = useMemo(() => {
    if (!kindOk || !section) return false;
    if (kind === 'wiki') return (WIKI_SECTIONS as readonly string[]).includes(section);
    return (SUPPORT_SECTIONS as readonly string[]).includes(section);
  }, [kind, kindOk, section]);

  useEffect(() => {
    if (!workspaceId || !kindOk) return;
    const controller = new AbortController();
    setSites(null);
    setMessage('');
    portalRequest<{ portals: Portal[]; workspaceKey: string }>(base, 'GET', undefined, undefined, controller.signal)
      .then(({ portals }) => {
        if (controller.signal.aborted) return;
        const wanted = expectedType(kind as 'wiki' | 'support');
        const list = portals.filter((p) => p.type === wanted);
        setSites(list);
        if (portalId && !list.some((p) => p.id === portalId)) {
          setMessage('Portal unavailable for this workspace.');
        } else {
          setMessage('');
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setMessage(errorMessage(e));
      });
    return () => controller.abort();
  }, [base, workspaceId, kind, kindOk, portalId, load]);

  if (!workspaceId || !kindOk) {
    return <Navigate to={`/workspaces/${workspaceId || ''}/settings`} replace />;
  }
  if (caps && !caps.canViewPortalSettings && !(kind === 'support' && caps.canAccessDeskCustomers)) {
    return (
      <SettingsCardShell style={{ padding: 24 }}>
        <h2>Portal settings unavailable</h2>
        <p>You do not have access to this portal configuration.</p>
        <Link to={`/workspaces/${workspaceId}/settings`}>Back to settings</Link>
      </SettingsCardShell>
    );
  }
  if (!section) {
    return (
      <Navigate
        to={`/workspaces/${workspaceId}/settings/configuration/${kind}/${defaultSection(kind)}${portalId ? `?portal=${portalId}` : ''}`}
        replace
      />
    );
  }
  if (kind === 'support' && section === 'customers-access') {
    return (
      <Navigate
        to={`/workspaces/${workspaceId}/settings/configuration/support/general${portalId ? `?portal=${portalId}` : ''}`}
        replace
      />
    );
  }
  if (!sectionOk) {
    return (
      <SettingsCardShell style={{ padding: 24 }}>
        <h2>Section unavailable</h2>
        <p>Unknown configuration section.</p>
        <Link to={`/workspaces/${workspaceId}/settings/configuration`}>Back to configuration</Link>
      </SettingsCardShell>
    );
  }

  if (!sites && !message) return <p>Loading portals…</p>;
  if (message && !sites?.length) {
    return (
      <section className="portal-settings">
        <p role="status">{message}</p>
        <ActionButton text="Retry" onClick={() => setLoad((n) => n + 1)} />
        <Link to={`/workspaces/${workspaceId}/settings/configuration`}>Choose a portal</Link>
      </section>
    );
  }

  const list = sites || [];
  if (list.length === 0) {
    return <Navigate to={`/workspaces/${workspaceId}/settings/configuration`} replace />;
  }
  if (!portalId) {
    if (list.length === 1) {
      return (
        <Navigate
          to={`/workspaces/${workspaceId}/settings/configuration/${kind}/${section}?portal=${list[0].id}`}
          replace
        />
      );
    }
    return <section className="portal-settings portal-workspace">
      <SettingsHeader title={sectionLabel(section)} description="Choose which portal to configure." />
      <div style={{maxWidth:420,marginTop:20}}>
        <SearchableSingleSelect options={list.map(p=>({id:p.id,label:p.name}))} value={null}
          placeholder="Choose a portal" onChange={id=>{if(id)setSearchParams({portal:id});}} />
      </div>
    </section>;
  }

  const portal = list.find((p) => p.id === portalId);
  if (!portal) {
    return (
      <SettingsCardShell style={{ padding: 24 }}>
        <h2>Portal unavailable</h2>
        <p>{message || 'This portal is not available in this workspace.'}</p>
        <Link to={`/workspaces/${workspaceId}/settings/configuration`}>Choose a portal</Link>
      </SettingsCardShell>
    );
  }

  const path = `${base}/${portal.id}`;
  const sections = kind === 'wiki' ? WIKI_SECTIONS : SUPPORT_SECTIONS;

  async function change(suffix: string, data: unknown, method = 'POST', propagate = false) {
    if (busy || !portal) return;
    setBusy(true);
    try {
      const result = await portalRequest<{ portal: Portal; txt?: { name: string; value: string } }>(
        path + suffix,
        method,
        data,
        portal.revision,
      );
      setSites((old) => (old || []).map((p) => (p.id === result.portal.id ? result.portal : p)));
      setMessage('Portal settings saved.');
      return result.txt;
    } catch (e) {
      setMessage(errorMessage(e));
      if(suffix==='/publications'&&e instanceof PortalRequestError && e.status===409){
        const latest=await portalRequest<{portal:Portal}>(path).catch(()=>null);
        if(latest)setSites(rows=>rows?.map(row=>row.id===portal.id?latest.portal:row)||[]);
      }
      if(propagate) throw e;
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  function goSection(next: string) {
    if (!portal) return;
    navigate(
      `/workspaces/${workspaceId}/settings/configuration/${kind}/${next}?portal=${portal.id}`,
    );
  }

  return (
    <section className="portal-settings portal-workspace">
      <SettingsHeader title={kind === 'support' ? 'Portal settings' : sectionLabel(section)} description={portal.name}>
        {list.length > 1 && <div style={{width:220,maxWidth:'100%'}}>
          <SearchableSingleSelect options={list.map(p=>({id:p.id,label:p.name}))}
            value={portal.id} allowClear={false} disabled={busy}
            onChange={id=>{if(id)setSearchParams({portal:id});}} />
        </div>}
        {kind === 'wiki' && (
          <SegmentedTabs<string> aria-label="Configuration sections" value={section}
            onChange={goSection} items={sections.map(value=>({value,label:sectionLabel(value),disabled:busy}))}/>
        )}
      </SettingsHeader>
      {message && <p role="status">{message}</p>}
      <SettingsCardShell key={portal.id + section} style={{ padding: 'clamp(14px, 2vw, 24px)', marginTop: 16 }}>
        {section === 'general' && (
          <GeneralSection
            portal={portal}
            workspaceId={workspaceId!}
            disabled={busy || !caps?.canManagePortals}
            save={async (slug) => {
              await change('', { slug }, 'PATCH', true);
            }}
            saveAccess={kind === 'support' ? async (portalAccess) => {
              await change('', { portalAccess }, 'PATCH', true);
            } : undefined}
          />
        )}
        {section === 'published-content' && (
          <PublishedContentSection
            path={path}
            workspaceId={workspaceId!}
            revision={portal.revision}
            disabled={busy || !caps?.canManagePortals}
            save={(data) => change('/publications', data)}
          />
        )}
        {section === 'audience' && (
          <AudienceSection
            portal={portal}
            path={path}
            disabled={busy}
            saveMode={async (mode, confirmPublic) => {
              await change('', { mode, confirmPublic }, 'PATCH',true);
            }}
            changeGrant={(email, revoke) => change('/grants', { email, revoke })}
          />
        )}
        {section === 'address-domains' && (
          <AddressDomainsSection portal={portal} busy={busy} update={data=>change('',data,'PATCH')} mutate={(s, d) => change(s, d)} />
        )}
        {section === 'appearance' && (
          <AppearanceSection logo={image=>change('/logo',{image})}
            portal={portal}
            disabled={busy}
            save={async (branding) => {
              await change('', { branding }, 'PATCH',true);
            }}
          />
        )}
        {section === 'customer-home' && (
          <CustomerHomeSection portal={portal} disabled={busy} save={data=>change('',data,'PATCH')}
          />
        )}
        {section === 'overview' && (
          <SupportOverviewSection
            workspaceId={workspaceId}
            portalId={portal.id}
            path={path}
            revision={portal.revision}
            disabled={busy}
            save={(data) => change('/desk', data)}
            saveError={message === 'Portal settings saved.' ? '' : message}
          />
        )}
      </SettingsCardShell>
      {kind === 'support' && section === 'general' && (
        <SettingsCardShell style={{ padding: 'clamp(14px, 2vw, 24px)', marginTop: 16 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Customers &amp; access</h3>
          <CustomersAccessSection
            workspaceId={workspaceId}
            portalId={portal.id}
            path={path}
            revision={portal.revision}
            disabled={busy}
            save={(data) => change('/desk', data)}
            changeGrant={(email, revoke) => change('/grants', { email, revoke })}
            saveError={message === 'Portal settings saved.' ? '' : message}
          />
        </SettingsCardShell>
      )}
    </section>
  );
}

function GeneralSection({
  portal,
  workspaceId,
  disabled,
  save,
  saveAccess,
}: {
  portal: Portal;
  workspaceId: string;
  disabled: boolean;
  save: (slug: string) => Promise<void>;
  saveAccess?: (portalAccess: 'OPEN' | 'RESTRICTED') => Promise<void>;
}) {
  const [slug, setSlug] = useState(portal.slug);
  const [access, setAccess] = useState<'OPEN' | 'RESTRICTED'>(portal.portalAccess === 'RESTRICTED' ? 'RESTRICTED' : 'OPEN');
  useEffect(() => setSlug(portal.slug), [portal.slug]);
  useEffect(() => setAccess(portal.portalAccess === 'RESTRICTED' ? 'RESTRICTED' : 'OPEN'), [portal.portalAccess]);
  const organisations = portal.organisations || [];
  const count = portal.organisationCount ?? organisations.length;
  const emptyRestricted = access === 'RESTRICTED' && (portal.organisationScope !== 'SELECTED' || count === 0);
  return (
    <div className={saveAccess ? 'portal-general-columns' : undefined}>
      <div>
      <p className="portal-help">The public slug is independent of the internal workspace name and key.</p>
      <label style={{ display: 'block', marginBottom: 12 }}>
        Portal slug
        <input
          value={slug}
          disabled={disabled}
          readOnly={disabled}
          onChange={(e) => setSlug(e.target.value.toLowerCase())}
          style={{ display: 'block', width: '100%', marginTop: 6, padding: '8px 10px' }}
        />
      </label>
      {!disabled ? (
      <ActionButton
        text="Save slug"
        enabled={slug !== portal.slug}
        onClick={() => void save(slug)}
      />
      ) : (
        <p className="portal-help">These portal settings are read-only for members.</p>
      )}
      </div>
      {saveAccess && (
        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>Portal access</h3>
          <p className="portal-help">Choose who can open this desk after they sign in.</p>
          <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: '12px 0' }}>
            <label style={{ display: 'block', marginBottom: 8, color: '#667085' }}>
              <input type="radio" name="portal-access" value="PUBLIC" disabled checked={false} readOnly /> Public — coming soon
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              <input type="radio" name="portal-access" value="OPEN" checked={access === 'OPEN'} onChange={() => setAccess('OPEN')} /> Open — any signed-in customer or internal user
            </label>
            <label style={{ display: 'block', marginBottom: 8 }}>
              <input type="radio" name="portal-access" value="RESTRICTED" checked={access === 'RESTRICTED'} onChange={() => setAccess('RESTRICTED')} /> Restricted — selected organisations only
            </label>
          </fieldset>
          {access === 'RESTRICTED' && (
            <div>
              <p>Associated organisations: {count}</p>
              {organisations.length > 0 && (
                <ul>
                  {organisations.map((org) => <li key={org.id}>{org.name}</li>)}
                </ul>
              )}
              {emptyRestricted && (
                <p role="alert">Select at least one organisation in Products &amp; Services. Restricted access stays closed until organisations are chosen. All organisations cannot open a Restricted desk.</p>
              )}
              <p>
                <Link to={`/workspaces/${workspaceId}/settings?tab=products-services`}>Open Products &amp; Services</Link>
              </p>
            </div>
          )}
          {!disabled ? (
          <ActionButton
            text="Save portal access"
            enabled={access !== (portal.portalAccess === 'RESTRICTED' ? 'RESTRICTED' : 'OPEN')}
            onClick={() => void saveAccess(access)}
          />
          ) : null}
        </div>
      )}
    </div>
  );
}

export type { WikiSection, SupportSection };
