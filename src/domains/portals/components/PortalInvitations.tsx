import {settingsTableStyle,settingsHeaderCellStyle,settingsHeaderRowStyle,settingsCellStyle,settingsRowStyle} from '../../../shared/components/settings/settingsTableStyles';
import { useEffect, useMemo, useState } from 'react';
import {showConfirm} from '../../../shared/components/notice';
import {useClientTablePage} from '../../../shared/components/settings/useClientTablePage';
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import ActionButton from '../../../shared/components/ActionButton';
import { errorMessage, portalRequest } from '../api/management';

type Invitation = { id: string; revokedAt: string | null; contact: { email: string; verifiedAt: string | null } };
type Props = { path: string; revision: number; disabled: boolean; change: (email: string, revoke: boolean) => Promise<unknown>; readOnly?: boolean };

export default function PortalInvitations({ path, revision, disabled, change, readOnly }: Props) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [query,setQuery]=useState('');
  const matches=useMemo(()=>invitations.filter(row=>row.contact.email.toLowerCase().includes(query.toLowerCase().trim())),[invitations,query]);
  const page=useClientTablePage(matches);
  useEffect(() => {
    const controller = new AbortController();
    portalRequest<{ grants: Invitation[] }>(path + '/grants', 'GET', undefined, undefined, controller.signal)
      .then(({ grants }) => { if (!controller.signal.aborted) { setInvitations(grants); setError(''); } })
      .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
    return () => controller.abort();
  }, [path, revision]);
  return <section>
    <h3>{readOnly ? 'Customers' : 'Portal invitations'}</h3>
    <p>{readOnly ? 'These people have used this desk. Access is decided by Portal access and organisation membership.' : 'Grant access by email. Invited people can use a sign-in link without joining an organisation.'}</p>
    {!readOnly && <form className="grant-form" onSubmit={event => { event.preventDefault(); void change(email.trim(), false); }}>
      <label>Email address<input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)}/></label>
      <ActionButton type="submit" text="Grant access" enabled={!disabled && Boolean(email.trim())}/>
    </form>}
    {error && <p role="alert">{error}</p>}
    {invitations.length>5&&<input style={{maxWidth:360}} type="search" aria-label="Find people" placeholder="Find people by email" value={query} onChange={e=>setQuery(e.target.value)}/>}
    <div className="portal-table"><table style={settingsTableStyle}>
      <thead><tr style={settingsHeaderRowStyle}>{(readOnly?['Email address','Status']:['Email address','Access','Actions']).map(h=><th key={h} style={settingsHeaderCellStyle}>{h}</th>)}</tr></thead>
      <tbody>{page.pageItems.map(invitation => <tr style={settingsRowStyle} key={invitation.id}><td style={settingsCellStyle}>{invitation.contact.email}</td><td style={settingsCellStyle}>{invitation.revokedAt ? 'Inactive' : invitation.contact.verifiedAt ? 'Verified' : 'Invited'}</td>
      {!readOnly && <td style={settingsCellStyle}>
      {!invitation.revokedAt && <ActionButton text="Revoke" enabled={!disabled} onClick={async() => {
        if(await showConfirm({variant:'warning',title:'Revoke portal access?',message:'This ends active sessions for '+invitation.contact.email+' on this portal.',confirmLabel:'Revoke'}))
          await change(invitation.contact.email,true);
      }}/>}</td>}</tr>)}</tbody></table></div>
    {!matches.length&&<p>{query?'No matching people.':readOnly?'No customers yet.':'No invitations yet.'}</p>}
    {matches.length>5&&<SettingsListControls {...page} onPageSizeChange={page.setPageSize} onPrev={page.goPrev} onNext={page.goNext}/>}
  </section>;
}
