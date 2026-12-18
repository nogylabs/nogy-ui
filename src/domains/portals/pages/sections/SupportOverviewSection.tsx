import {useState} from 'react';
import SegmentedTabs from '../../../../shared/components/SegmentedTabs';
import ServiceDeskSettings from '../../components/ServiceDeskSettings';

type Props = {
  workspaceId: string;
  portalId: string;
  path: string;
  revision: number;
  disabled?: boolean;
  save: (data: unknown) => Promise<unknown>;
  saveError?: string;
};


const areas=[
  {value:'Forms',label:'Request types',help:'Connect a published form and choose the fields and statuses customers see.'},
  {value:'Customer actions',label:'Transitions',help:'Enable the actions customers can take for each request type.'},
  {value:'Staff',label:'Staff',help:'Review workspace access and choose the agents who can reply.'},
  {value:'Offerings',label:'Offerings',help:'Connect products and services to your request types.'},
  {value:'SLAs',label:'SLAs',help:'Set time targets for first response and resolution.'}
];
export default function SupportOverviewSection(props:Props){
  const [tab,setTab]=useState('Forms');
  return <div className="portal-config-section">
    <SegmentedTabs aria-label="Support settings" value={tab} onChange={setTab} items={areas}/>
    <p className="portal-help">{areas.find(a=>a.value===tab)?.help}</p>
    <ServiceDeskSettings key={tab} {...props} tab={tab} disabled={!!props.disabled}/>
  </div>
}
