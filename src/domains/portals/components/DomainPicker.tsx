import {useEffect, useState} from 'react';
import SearchableSingleSelect from '../../../shared/components/SearchableSingleSelect';
import {portalRequest} from '../api/management';

export default function DomainPicker({base,value,onChange,disabled}:{
  base:string;value:string;onChange:(v:string)=>void;disabled:boolean;
}){
  const [hosts,setHosts]=useState<string[]>([]);
  const [status,setStatus]=useState('Loading approved domains…');
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(disabled) return;
    const c=new AbortController();
    portalRequest<{hosts:string[]}>(base+'/available-domains','GET',undefined,undefined,c.signal)
      .then(data=>{
        if(c.signal.aborted)return;
        setHosts(data.hosts);
        if(value && !data.hosts.includes(value))onChange('');
        setStatus(data.hosts.length?'':'No approved domains are available. You can use the portal address or ask a system administrator to approve a hostname.');
      }).catch(()=>{if(!c.signal.aborted){setHosts([]);onChange('');setStatus('Unable to load domains. Try again.')}});
    return ()=>c.abort();
  },[base,disabled,reload,value,onChange]);
  return <div style={{maxWidth:480}} onFocusCapture={()=>setReload(x=>x+1)}>
    <SearchableSingleSelect options={hosts.map(id=>({id,label:id}))} value={value||null}
      placeholder="Choose an approved hostname" searchPlaceholder="Search approved hostnames"
      disabled={disabled} onChange={v=>onChange(v||'')} />
    {status&&<p className="portal-help" role="status">{status}</p>}
  </div>;
}
