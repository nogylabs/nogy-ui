import {useState} from 'react';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import PortalInvitations from '../../components/PortalInvitations';
import ServiceDeskSettings from '../../components/ServiceDeskSettings';

type Props = {
  workspaceId: string;
  portalId: string;
  path: string;
  revision: number;
  disabled?: boolean;
  save: (data: unknown) => Promise<unknown>;
  changeGrant: (email: string, revoke?: boolean) => Promise<unknown>;
  saveError?: string;
};

/** Support Customers & access (NG-796-P8). */
export default function CustomersAccessSection(props: Props) {
  const [tab,setTab]=useState('customers');
  return (
    <div className="portal-config-section">
      <SegmentedTabs aria-label="Access settings" value={tab} onChange={setTab} items={[
        {value:'customers',label:'Customers'},{value:'organisations',label:'Organisations'},{value:'approval',label:'Access requests'}
      ]}/>
      {tab!=='customers'?
      <ServiceDeskSettings
        tab={tab==='approval'?'Access requests':'Organisations'}
        path={props.path}
        workspaceId={props.workspaceId}
        portalId={props.portalId}
        revision={props.revision}
        disabled={!!props.disabled}
        save={props.save}
        saveError={props.saveError || ''}
      />
      :
      <PortalInvitations
        path={props.path}
        disabled={!!props.disabled}
        revision={props.revision}
        change={props.changeGrant}
      />}
    </div>
  );
}
