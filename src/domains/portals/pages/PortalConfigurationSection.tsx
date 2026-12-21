import RequestTypesSection from './sections/RequestTypesSection';
import SettingsHeader from '../../../shared/components/settings/SettingsHeader';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import HelpCentreEditableValue, { helpCentreInputStyle } from '../components/HelpCentreEditableValue';
import { showConfirm } from '../../../shared/components/notice';
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import {
  PortalRequestError,
  errorMessage,
  portalRequest,
  type Portal,
  type PortalType,
} from '../api/management';
import AddressDomainsSection, {PortalAvailability} from './sections/AddressDomainsSection';
import CustomerHomeSection from './sections/CustomerHomeSection';
import CustomersAccessSection from './sections/CustomersAccessSection';
import PublishedContentSection from './sections/PublishedContentSection';
import SupportOverviewSection from './sections/SupportOverviewSection';
import './settings.css';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';
import { useWorkspaceCapabilities } from '../../../shared/capabilities/useWorkspaceCapabilities';

const WIKI_SECTIONS = ['general', 'published-content'] as const;
const SUPPORT_SECTIONS = ['general', 'overview','request-types','offerings','published-content'] as const;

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
    'request-types':'Request types', offerings:'Offerings',
  };
  return map[section] || section;
}

export default function PortalConfigurationSection() {
  const { kind, section } = useParams();
  const { workspaceId } = useWorkspaceRouteIds();
  const { caps } = useWorkspaceCapabilities(workspaceId);
  const [searchParams, setSearchParams] = useSearchParams();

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
  if (caps && !caps.canViewPortalSettings && !(kind === 'support' && section==='general' && caps.canAccessDeskCustomers)) {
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
  if(kind==='support'&&['transitions','customer-actions','forms'].includes(section)){
    return <Navigate to={`/workspaces/${workspaceId}/settings/configuration/support/request-types${portalId?'?portal='+portalId:''}`} replace/>;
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
      if(e instanceof PortalRequestError && e.status===409){
        const latest=await portalRequest<{portal:Portal}>(path).catch(()=>null);
        if(latest)setSites(rows=>rows?.map(row=>row.id===portal.id?latest.portal:row)||[]);
      }
      if(propagate) throw e;
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="portal-settings portal-workspace">
      {section === 'request-types' ? (
        list.length > 1 ? <div style={{width:220,maxWidth:'100%',marginLeft:'auto'}}>
          <SearchableSingleSelect options={list.map(p=>({id:p.id,label:p.name}))}
            value={portal.id} allowClear={false} disabled={busy}
            onChange={id=>{if(id)setSearchParams({portal:id});}} />
        </div> : null
      ) : (
        <SettingsHeader title={section === 'general' ? 'Portal settings' : sectionLabel(section)} description={portal.name}>
          {list.length > 1 && <div style={{width:220,maxWidth:'100%'}}>
            <SearchableSingleSelect options={list.map(p=>({id:p.id,label:p.name}))}
              value={portal.id} allowClear={false} disabled={busy}
              onChange={id=>{if(id)setSearchParams({portal:id});}} />
          </div>}
        </SettingsHeader>
      )}
      {message && <p role="status">{message}</p>}
      <SettingsCardShell key={portal.id + section} style={{ padding: 'clamp(14px, 2vw, 24px)', marginTop: 16 }}>
        {section === 'general' && (
          <>
          {kind==='wiki' && <PortalAvailability portal={portal} busy={busy || !caps?.canManagePortals} update={data=>change('',data,'PATCH')}/>}
          <GeneralSection
            portal={portal}
            workspaceId={workspaceId!}
            disabled={busy || !caps?.canManagePortals}
            save={async (slug) => {
              await change('', { slug }, 'PATCH', true);
            }}
            saveDescriptions={async (data) => {
              await change('', data, 'PATCH', true);
            }}
            saveAccess={async (portalAccess) => {
              const confirmPublic = portalAccess === 'PUBLIC';
              if (confirmPublic && !await showConfirm({title:'Make documentation public?',message:'Anyone on the web will be able to read all published pages and their displayed files.',confirmLabel:'Make public'})) throw new Error('Portal access was not changed');
              await change('', { portalAccess, confirmPublic }, 'PATCH', true);
            }}
          />
          </>
        )}
        {section === 'published-content' && <PublishedContentSection path={path} workspaceId={workspaceId}
          slug={portal.slug} canEdit={!!caps?.canEditWiki} />}
        {section === 'address-domains' && (
          <AddressDomainsSection portal={portal} busy={busy} update={data=>change('',data,'PATCH')} mutate={(s, d) => change(s, d)} />
        )}
        {section === 'customer-home' && (
          <CustomerHomeSection portal={portal} disabled={busy} save={data=>change('',data,'PATCH')}
          />
        )}
        {section==='request-types'&&<>
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Request types</h3>
          <RequestTypesSection key={path} path={path} revision={portal.revision}
            canManage={!!caps?.canManagePortals} busy={busy} save={data=>change('/desk',data,'POST',true)}/>
        </>}
        {(section==='overview'||section==='offerings') && (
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
      {section === 'general' && (
        <SettingsCardShell style={{ padding: 'clamp(14px, 2vw, 24px)', marginTop: 16 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Customers &amp; access</h3>
          <CustomersAccessSection documentation={kind === "wiki"}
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
  saveAccess,saveDescriptions,
}: {
  portal: Portal;
  workspaceId: string;
  disabled: boolean;
  save: (slug: string) => Promise<void>;
  saveDescriptions:(data:Record<string,string>)=>Promise<void>;
  saveAccess?: (portalAccess: 'PUBLIC' | 'OPEN' | 'RESTRICTED') => Promise<void>;
}) {
  const access = portal.portalAccess ?? 'OPEN';
  const organisations = portal.organisations || [];
  const count = portal.organisationCount ?? organisations.length;
  const emptyRestricted = access === 'RESTRICTED' && (portal.organisationScope !== 'SELECTED' || count === 0);
  const accessLabel = access === 'PUBLIC' ? 'Public' : access === 'RESTRICTED' ? 'Restricted' : 'Open';
  const fieldStyle = helpCentreInputStyle({ maxWidth: '100%', width: '100%' });
  return (
    <div className={saveAccess ? 'portal-general-columns' : undefined}>
      <div>
      <HelpCentreEditableValue
        label="Portal slug"
        description="The public slug is independent of the internal workspace name and key."
        display={portal.slug}
        isReadOnly={disabled}
        disabled={disabled}
        editLabel="Edit portal slug"
        initialValue={portal.slug}
        onSave={(slug) => save(slug.toLowerCase())}
      >
        {({ value, setValue }) => (
          <input
            aria-label="Portal slug"
            value={value}
            onChange={(event) => setValue(event.target.value.toLowerCase())}
            style={fieldStyle}
            autoFocus
          />
        )}
      </HelpCentreEditableValue>
      {disabled ? <p className="portal-help">These portal settings are read-only for members.</p> : null}
      </div>
      {saveAccess && (
        <div>
          <HelpCentreEditableValue
            label="Portal access"
            description={access==='PUBLIC'?'Anyone can read published pages on the web.':access==='OPEN'?'Available to signed-in customers and internal users.':'Available to members of selected organisations only.'}
            display={accessLabel}
            isReadOnly={disabled}
            disabled={disabled}
            editLabel="Edit portal access"
            initialValue={access}
            onSave={(next) => {
              if (next === 'PUBLIC' || next === 'OPEN' || next === 'RESTRICTED') return saveAccess(next);
            }}
          >
            {({ value, setValue }) => (
              <SearchableSingleSelect value={value} allowClear={false} disabled={disabled}
                options={[
                  ...(portal.type==='DOCUMENTATION'?[{id:'PUBLIC',label:'Public',secondary:'Anyone can read published pages'}]:[]),
                  {id:'OPEN',label:'Open',secondary:'Any signed-in customer or internal user'},
                  {id:'RESTRICTED',label:'Restricted',secondary:'Selected organisations only'},
                ]}
                onChange={id=>{if(id==='PUBLIC'||id==='OPEN'||id==='RESTRICTED')setValue(id)}}/>
            )}
          </HelpCentreEditableValue>
          {access === 'RESTRICTED' && (
            <div>
              <p>Associated organisations: {count}</p>
              {organisations.length > 0 && (
                <ul>
                  {organisations.map((org) => <li key={org.id}>{org.name}</li>)}
                </ul>
              )}
              {emptyRestricted && (
                <p role="alert">Select at least one organisation in Products &amp; Services. Restricted access stays closed until organisations are chosen. All organisations cannot open a Restricted portal.</p>
              )}
              <p>
                <Link to={`/workspaces/${workspaceId}/settings?tab=products-services`}>Open Products &amp; Services</Link>
              </p>
            </div>
          )}
        </div>
      )}
      <div>
        {portal.type==='SERVICE_DESK'&&(
          <HelpCentreEditableValue
            label="Service Desk description"
            description="Shown on the Service Desk card in the Help Centre."
            display={portal.supportDescription?.trim() ? portal.supportDescription : 'NONE'}
            isReadOnly={disabled}
            disabled={disabled}
            editLabel="Edit Service Desk description"
            initialValue={portal.supportDescription || ''}
            onSave={async (supportDescription) => { await saveDescriptions({ supportDescription }); }}
          >
            {({ value, setValue }) => (
              <textarea aria-label="Service Desk description" rows={2} maxLength={500} value={value} onChange={(event) => setValue(event.target.value)} style={fieldStyle} autoFocus />
            )}
          </HelpCentreEditableValue>
        )}
        <HelpCentreEditableValue
          label="Documentation description"
          description="Shown on the Documentation card in the Help Centre."
          display={portal.documentationDescription?.trim() ? portal.documentationDescription : 'NONE'}
          isReadOnly={disabled}
          disabled={disabled}
          editLabel="Edit documentation description"
          initialValue={portal.documentationDescription || ''}
            onSave={async (documentationDescription) => { await saveDescriptions({ documentationDescription }); }}
        >
          {({ value, setValue }) => (
            <textarea aria-label="Documentation description" rows={2} maxLength={500} value={value} onChange={(event) => setValue(event.target.value)} style={fieldStyle} autoFocus />
          )}
        </HelpCentreEditableValue>
      </div>
    </div>
  );
}

export type { WikiSection, SupportSection };
