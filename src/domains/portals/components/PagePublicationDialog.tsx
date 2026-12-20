import {Globe, Lock, RefreshCw} from 'lucide-react';
import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmActionModal from '../../../shared/components/ConfirmActionModal';
import MatrixCheckbox from '../../../shared/components/MatrixCheckbox';
import {portalRequest,errorMessage} from '../api/management';

const audiences = {
  PUBLIC:'Anyone can read this page on the web.',
  OPEN:'Anyone with a verified Help Centre account can read this page after signing in.',
  RESTRICTED:'Only signed-in customers in selected organisations can read this page.',
};
type Visibility = {title:string;published:boolean;enabled:boolean;access:keyof typeof audiences;
  descendants:number;limit:number;revision:number;digest:string;url:string|null};

export default function PagePublicationDialog({workspaceId,pageId,onChange}:{workspaceId:string;pageId:string;onChange?:()=>void}){
  const path='/api/workspaces/'+workspaceId+'/portals/documentation/visibility/'+pageId;
  const [value,setValue]=useState<Visibility>();
  const [open,setOpen]=useState(false);
  const [branch,setBranch]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);

  useEffect(()=>{
    const controller=new AbortController();
    setValue(undefined);setOpen(false);setError('');
    portalRequest<Visibility>(path,'GET',undefined,undefined,controller.signal)
      .then(data=>{if(!controller.signal.aborted)setValue(data)})
      .catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e))});
    return ()=>controller.abort();
  },[path,reload]);

  if (!value) return error?<ActionIconButton icon={RefreshCw} title={error+' Retry'} onClick={()=>setReload(n=>n+1)}/>:null;
  const action=value.published?'Make private':'Publish';
  const label='Include subpages ('+value.descendants+')';
  async function save(){
    if (!value || busy) return;
    setBusy(true);
    try{
      const data=await portalRequest<Visibility>(path,'POST',{
        published:!value.published,includeSubpages:branch,digest:value.digest
      },value.revision);
      setValue(data);setOpen(false);onChange?.();
    }catch(e){
      setError(errorMessage(e));
      const fresh=await portalRequest<Visibility>(path).catch(()=>null);
      if(fresh){setValue(fresh);setBranch(false)}
      else setOpen(false);
    }finally{setBusy(false)}
  }
  return <>
    <ActionIconButton icon={value.published?Globe:Lock} size={18}
      title={(value.published?'Published':'Private')+' · '+action}
      onClick={()=>{setBranch(false);setError('');setOpen(true)}}/>
    {open && createPortal(<ConfirmActionModal open title={value.published?'Make this page private?':'Publish this page?'}
      message={<><strong>{value.title}</strong><p>{value.published?
        'This page and its files will no longer be available in the Help Centre. Published subpages stay visible unless included.':
        audiences[value.access]+' Future published edits and files shown on the page will also be visible.'}</p>
        {!value.enabled && <p>The portal is currently offline.</p>}
        {value.url && <a href={value.url} target="_blank" rel="noreferrer">View published article</a>}</>}
      extraContent={<>
        {value.descendants>0 && <div style={{display:'flex',gap:8,alignItems:'center',marginTop:16}}>
          <MatrixCheckbox aria-label={label} checked={branch} disabled={busy || value.descendants>=value.limit} onChange={setBranch}/>{label}
        </div>}
        {value.descendants>=value.limit && <p>Select a smaller branch to include subpages. The limit is {value.limit} pages.</p>}
        {error && <p role="alert">{error}</p>}
      </>}
      confirmLabel={action} loading={busy} onConfirm={()=>void save()} onCancel={()=>setOpen(false)}/>,document.body)}
  </>;
}
