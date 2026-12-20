import {showConfirm} from '../../../../shared/components/notice';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import { useState } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import PortalInvitations from '../../components/PortalInvitations';
import type { Portal } from '../../api/management';

type Props = {
  portal: Portal;
  path: string;
  disabled?: boolean;
  saveMode: (mode: 'PUBLIC' | 'RESTRICTED', confirmPublic: boolean) => Promise<void>;
  changeGrant: (email: string, revoke?: boolean) => Promise<unknown>;
};

export default function AudienceSection({ portal, path, disabled, saveMode, changeGrant }: Props) {
  const isDocs = portal.type === 'DOCUMENTATION';
  const [mode, setMode] = useState(portal.mode === 'PUBLIC' ? 'PUBLIC' : 'RESTRICTED');
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState('');

  async function applyMode() {
    if (!isDocs || busy || disabled) return;
    if (mode === 'PUBLIC' && !await showConfirm({title:'Make documentation public?',message:'Anyone with the address can read released pages. Internal pages stay private.',confirmLabel:'Make public'})) return;
    setBusy(true);
    setLocalMsg('');
    try {
      await saveMode(mode as 'PUBLIC' | 'RESTRICTED', mode === 'PUBLIC');
      setLocalMsg('Audience saved.');
    } catch (e) {
      setLocalMsg(e instanceof Error ? e.message : 'Could not save audience.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="portal-config-section">
      {isDocs ? (
        <>
          <p className="portal-help">
            Public sites expose only explicitly released pages. Restricted sites require an invitation.
          </p>
          <SegmentedTabs<'PUBLIC'|'RESTRICTED'> aria-label="Reader access" value={mode==='PUBLIC'?'PUBLIC':'RESTRICTED'} onChange={setMode}
            items={[{value:'RESTRICTED',label:'Invited readers',disabled:busy||disabled},{value:'PUBLIC',label:'Public documentation',disabled:busy||disabled}]} />
          <div className="actions" style={{ marginTop: 12 }}>
            <ActionButton
              text="Save audience"
              color="black"
              enabled={!busy && !disabled && mode !== (portal.mode === 'PUBLIC' ? 'PUBLIC' : 'RESTRICTED')}
              onClick={() => void applyMode()}
            />
          </div>
          {localMsg && <p role="status">{localMsg}</p>}
        </>
      ) : (
        <p className="portal-help">
          Support portals use Open or Restricted portal access. Manage organisations under Products &amp; Services.
          Invitations do not open a desk.
        </p>
      )}
      <h4 style={{ marginTop: 24 }}>Invitations</h4>
      <PortalInvitations
        path={path}
        disabled={disabled || busy}
        revision={portal.revision}
        change={changeGrant}
      />
    </div>
  );
}
