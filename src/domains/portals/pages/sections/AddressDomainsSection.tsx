import {showConfirm} from '../../../../shared/components/notice';
import {useState} from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import SettingsToggleRow from '../../../../shared/components/settings/SettingsToggleRow';
import PortalDomains from '../../components/PortalDomains';
import {portalAddress,type Portal} from '../../api/management';

type Props = {
  portal: Portal;
  busy?: boolean;
  update:(data:unknown)=>Promise<unknown>;
  mutate: (suffix: string, data?: unknown) => Promise<{ name: string; value: string } | undefined>;
};

/** Address & domains (NG-796-P7). */
export default function AddressDomainsSection({ portal, busy, mutate, update }: Props) {
  const [key,setKey]=useState(portal.publicKey||'');
  const {primary,live,origin}=portalAddress(portal);
  return (
    <div className="portal-config-section">
      <p className="portal-help">
        Use the portal address on its own, or choose an approved domain. After verification the portal address redirects to your domain.
      </p>
      <PortalAvailability portal={portal} busy={busy} update={update}/>
      <form onSubmit={e=>{e.preventDefault();if(!busy)void update({publicKey:key});}}>
        <label style={{maxWidth:480}}>Portal key<input value={key} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={e=>setKey(e.target.value.toLowerCase())}/></label>
        <p>Previous keys stay reserved. Reading links redirect to the new address.</p>
        <ActionButton type="submit" text="Save key" color="black" enabled={!busy&&key!==portal.publicKey&&!!key}/>
      </form>
      <dl>
        {origin && (
          <>
            <dt>Portal address</dt>
            <dd className="portal-address">{live?<a href={origin} aria-label={'Open portal '+origin} target="_blank" rel="noopener noreferrer">{origin}</a>:origin}</dd>
          </>
        )}
        <dt>Primary domain</dt>
        <dd>{primary?.hostnameAscii || 'None'}</dd>
      </dl>
      <PortalDomains portal={portal} busy={!!busy} mutate={mutate} />
    </div>
  );
}

export function PortalAvailability({portal,busy,update}:Pick<Props,'portal'|'busy'|'update'>) {
  const {live}=portalAddress(portal);
  const description = portal.desiredEnabled
    ? (live ? 'Visitors can open this portal.' : 'Waiting for installation or domain verification.')
    : 'When enabled, visitors can open this portal.';
  return (
      <div>
        <SettingsToggleRow
          title="Live"
          description={description}
          enabled={portal.desiredEnabled}
          isReadOnly={false}
          disabled={!!busy}
          onToggle={async (enabled) => {
            if (enabled || await showConfirm({title:'Disable portal?',message:'Visitors will lose access until you enable this portal again.',variant:'warning',confirmLabel:'Disable portal'})) {
              void update({desiredEnabled: enabled});
            }
          }}
        />
      </div>
  );
}
