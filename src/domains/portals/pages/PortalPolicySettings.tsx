import { useEffect, useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import { SettingsCardShell } from '../../../shared/components/settings/SettingsCardShell';
import { errorMessage, portalRequest, type Policy } from '../api/management';
import './settings.css';

const path = '/api/admin/portals/policy';
const splitHosts = (input: string) => input.split(/[\s,]+/).filter(Boolean);
export default function PortalPolicySettings() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [load, setLoad] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    portalRequest<{ policy: Policy; canEdit: boolean }>(path, 'GET', undefined, undefined, ctrl.signal)
      .then(data => { setPolicy(data.policy); setCanEdit(data.canEdit); setMessage(''); })
      .catch(e => { if (!ctrl.signal.aborted) setMessage(errorMessage(e)); });
    return () => ctrl.abort();
  }, [load]);
  async function save(form: HTMLFormElement) {
    if (!policy || busy || !canEdit) return;
    const f = new FormData(form);
    setBusy(true);
    try {
      const saved = await portalRequest<{ policy: Policy }>(path, 'PATCH', {
        enabled: f.has('enabled'), ingressMode: f.get('ingressMode'), dnsTarget: String(f.get('target')).trim() || null,
        approvedHostnames: splitHosts(String(f.get('approved'))), permittedSuffixes: splitHosts(String(f.get('permitted'))), reservedHosts: splitHosts(String(f.get('reserved'))),
        maxPortals: Number(f.get('maxPortals')), maxDomains: Number(f.get('maxDomains')), proofTtlSeconds: Number(f.get('ttl')),
      }, policy.revision);
      setPolicy(saved.policy); setMessage('Portal policy saved.');
    } catch (e) { setMessage(errorMessage(e)); } finally { setBusy(false); }
  }
  return <main className="portal-settings">
    <h1>Portal policy</h1>
    <p>Decide whether workspaces can publish help articles or accept customer requests. Workspace managers customise their sites in Workspace settings.</p>
    {message && <p role="status" className="notice">{message}</p>}
    {policy ? <>
      <form key={policy.revision + '-' + load} onSubmit={e => { e.preventDefault(); void save(e.currentTarget); }}>
        <fieldset className="policy-grid" disabled={!canEdit || busy}>
          <SettingsCardShell style={{padding:24}}>
          <h2>Availability</h2>
          <p>Switching this off takes every portal offline. Drafts and saved settings are kept.</p>
          <label className="inline"><input name="enabled" type="checkbox" role="switch" defaultChecked={policy.enabled}/> Enable workspace portals</label>
          <p>Saved state · <strong>{policy.enabled ? 'Enabled' : 'Disabled'}</strong></p>
          </SettingsCardShell>
          <SettingsCardShell style={{padding:24}}>
          <h2>Domains &amp; HTTPS</h2>
          <p>The default /portals/ address works without DNS. For custom domains, choose who manages certificates. Use External controller if your gateway already handles HTTPS. Enter the DNS name that site owners should point to.</p>
          <label>TLS management<select name="ingressMode" defaultValue={policy.ingressMode}>
            <option value="EXTERNAL">External controller</option><option value="MANAGED_CADDY">Managed Caddy</option></select></label>
          <label>DNS target<input name="target" defaultValue={policy.dnsTarget || ''}/></label>
          <p>List allowed endings such as example.org, one per line. Reserve your staff and administration hosts so a portal cannot claim them.</p>
          <label>Permitted domain suffixes<textarea name="permitted" rows={2} defaultValue={policy.permittedSuffixes.join('\n')}/></label>
          <label>Approved hostnames<textarea name="approved" rows={4} placeholder="support.example.com" defaultValue={policy.approvedHostnames.join('\n')}/></label>
          <p>Enter one exact hostname per line. Managers can select approved, unoccupied names within the permitted suffixes. Reserved names always stay unavailable.</p>
          <label>Reserved hostnames<textarea name="reserved" rows={2} defaultValue={policy.reservedHosts.join('\n')}/></label>
          </SettingsCardShell>
          <SettingsCardShell style={{padding:24}}>
          <h2>Limits</h2><p>Set how many sites a workspace can manage and how many addresses can lead to each site.</p>
          <label>Portals per workspace<input name="maxPortals" type="number" min={1} required defaultValue={policy.maxPortals}/></label>
          <label>Domains per portal<input name="maxDomains" type="number" min={1} required defaultValue={policy.maxDomains}/></label>
          </SettingsCardShell>
          <SettingsCardShell style={{padding:24}}><h2>Diagnostics</h2>
          <p>{policy.enabled ? 'Open the workspace portal and check its address for ownership, routing and certificate status.' : 'Enable workspace portals and save before opening a site.'}</p>
          <details><summary>Advanced verification</summary><p>How long a domain ownership challenge is valid. For example, 3600 seconds is one hour.</p>
          <label>Proof lifetime in seconds<input name="ttl" type="number" min={1} max={86400} required defaultValue={policy.proofTtlSeconds}/></label>
          </details></SettingsCardShell>
          {canEdit && <div><ActionButton type="submit" text="Save policy" color="black" enabled={!busy}/></div>}
        </fieldset>
      </form>
      {!canEdit && <p>Only a system administrator can edit this policy.</p>}
    </> : !message && <p>Loading policy…</p>}
    {message && <ActionButton text="Reload policy" enabled={!busy} onClick={() => setLoad(n => n + 1)}/>}
  </main>;
}
