import {showConfirm} from '../../../shared/components/notice';
import DomainPicker from './DomainPicker';
import {useParams} from 'react-router-dom';
import { useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import { type Portal, type PortalDomain, typeLabel } from '../api/management';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

export type DomainMutation = (suffix: string, data?: unknown) => Promise<{ name: string; value: string } | undefined>;
const actionNames: Record<string, string> = { challenge: 'Generate TXT', retry: 'Retry verification', primary: 'Make primary', disable: 'Disable domain', detach: 'Detach domain' };
const when = (value: string | null) => value ? new Date(value).toLocaleString() : 'Pending';
export default function PortalDomains({ portal, busy, mutate }: { portal: Portal; busy: boolean; mutate: DomainMutation }) {
  const {workspaceId}=useWorkspaceRouteIds();
  const [host, setHost] = useState('');
  const [challenge, setChallenge] = useState<{ id: string; name: string; value: string } | null>(null);
  const [copyMessage, setCopyMessage] = useState('');
  async function act(d: PortalDomain, action: string) {
    if ((action === 'disable' || action === 'detach') && !await showConfirm({title:actionNames[action]+'?',message:'Visitors will lose access through '+d.hostnameAscii+'.',confirmLabel:actionNames[action]})) return;
    const proof = await mutate('/domains/' + d.id + '/' + action, action === 'detach' ? { confirm: true } : {});
    if (proof) { setChallenge({ id: d.id, ...proof }); setCopyMessage(''); }
  }
  return <section>
    <h2>Custom domains</h2>
    {portal.publicKey&&<p>Without a domain, visitors use /portals/{portal.publicKey}. Adding a domain pauses access until verification succeeds. Detach all domains to return to the portal address.</p>}
    <form onSubmit={async e => { e.preventDefault(); if(host) await mutate('/domains', { hostname: host }); }}>
      <DomainPicker base={'/api/workspaces/'+workspaceId+'/portals'} value={host} onChange={setHost} disabled={busy}/>
      <ActionButton type="submit" text="Attach domain" enabled={!!host && !busy && portal.allowedActions.includes('attach')}/>
    </form>
    {portal.domains.filter(d => !d.detachedAt).map(d => {
      const loopback = ['doc','support','doc-lab','support-lab'].map(name=>name+(portal.localPortalHostSuffix||'')+'.localhost').includes(d.hostnameAscii) && portal.localPreviewAvailable;
      return <details className="domain" key={d.id} open>
        <summary>{d.hostnameAscii} · {d.primary ? 'Primary' : 'Alias'}</summary>
        {loopback ? <p>Local {typeLabel(portal.type).toLowerCase()} preview uses the loopback gateway. DNS verification is optional here.</p> :
          <p>{portal.dnsTarget ? 'Point a CNAME at ' + portal.dnsTarget + '.' : 'Point this hostname at the installation ingress.'}</p>}
        <dl><dt>Ownership</dt><dd>{d.state}</dd><dt>Routing</dt><dd>{d.routingState}</dd>
          <dt>HTTPS</dt><dd>{d.tlsState}</dd><dt>Last check</dt><dd>{when(d.checkedAt)}</dd>
          {d.checks.map(c => <div key={c.kind} style={{ display: 'contents' }}><dt>{c.kind} retry</dt><dd>{when(c.dueAt)} {c.lastError && '· ' + c.lastError.replace(/_/g, ' ').toLowerCase()}</dd></div>)}</dl>
        <div className="actions">{d.allowedActions.map(action => <ActionButton key={action} text={actionNames[action]}
          enabled={!busy} onClick={() => { void act(d, action); }}/>)}</div>
        {challenge?.id === d.id && <div role="status"><strong>TXT record</strong><p><code>{challenge.name}</code></p><p><code>{challenge.value}</code></p>
          <p>Copy this value before leaving the page.</p><ActionButton text="Copy TXT value" onClick={() => {
            void navigator.clipboard?.writeText(challenge.value).then(() => setCopyMessage('Copied.'), () => setCopyMessage('Select the displayed value and copy it manually.'));
            if (!navigator.clipboard) setCopyMessage('Select the displayed value and copy it manually.');
          }}/>{copyMessage}</div>}
      </details>;
    })}
  </section>;
}
