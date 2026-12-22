import {ConfirmModal} from '../../../shared/components/notice/NoticeHost';
import PublicationTree from './PublicationTree';
import { useEffect, useState } from 'react';
import PublishedArticle from '../../../shared/rich-document/reader/PublishedArticle';
import ActionButton from '../../../shared/components/ActionButton';
import { portalRequest, errorMessage } from '../api/management';

type Publication={id:string;slug:string;currentGeneration:number|null;releases:{generation:number;title:string;versionNumber:number}[]};
type Page={id:string;title:string;versionNumber:number;portalPublications:Publication[]};
type Preview={pageId:string;slug:string;versionNumber:number;title:string;safeText:string;digest:string;childCount:number;count:number;
  blockers:{pageId:string;title:string;warnings:string[]}[];files:{id:string;file:{originalFileName:string;checksumSha256:string}}[]};
type Props={pageId?:string;path:string;workspaceId:string;revision:number;disabled:boolean;save:(input:unknown)=>Promise<unknown>};
export default function PortalPublications({pageId,path,workspaceId,revision,disabled,save}:Props){
  const [withdrawDigest,setWithdrawDigest]=useState<string|null>(null);
  const [pages,setPages]=useState<Page[]>([]),[id,setId]=useState(pageId||''),[preview,setPreview]=useState<Preview|null>(null);
  const [slug,setSlug]=useState<string|null>(null),[indexable,setIndexable]=useState(false);
  const [branch,setBranch]=useState(false),[refresh,setRefresh]=useState(0),[message,setMessage]=useState('');
  useEffect(()=>{
    const c=new AbortController();
    if(!id)return;
    portalRequest<{pages:Page[]}>(path+'/publications?pageId='+encodeURIComponent(id),'GET',undefined,undefined,c.signal).then(data=>{if(!c.signal.aborted)setPages(data.pages);})
      .catch(e=>{if(!c.signal.aborted)setMessage(errorMessage(e));});
    return ()=>c.abort();
  },[path,revision,id]);
  useEffect(()=>{
    const c=new AbortController();
    setWithdrawDigest(null);setPreview(null);setSlug(null);setMessage('');setIndexable(false);
    if(id)portalRequest<Preview>(path+'/publications/preview/'+id+'?scope='+(branch?'branch':'pageOnly'),'GET',undefined,undefined,c.signal)
      .then(data=>{if(!c.signal.aborted){setPreview(data);}})
      .catch(e=>{if(!c.signal.aborted)setMessage(errorMessage(e));});
    return ()=>c.abort();
  },[id,path,revision,branch,refresh]);
  const pub=pages.find(p=>p.id===id)?.portalPublications[0];
  const selectedSlug=slug??preview?.slug??'';
  async function confirm(action:'release'|'withdraw'){
    if(!preview || preview.pageId!==id)return;
    try{await save({action,pageId:id,digest:preview.digest,scope:branch?'branch':'pageOnly',slug:selectedSlug,indexable})}
    catch(e){setMessage(errorMessage(e))}
    finally{setRefresh(v=>v+1)}
  }
  const live=pub?.releases.find(r=>r.generation===pub.currentGeneration);
  return <section>
    {!pageId&&<PublicationTree path={path} revision={revision} selected={id} select={v=>{setPreview(null);setBranch(false);setId(v)}}/>}
    {message && <p role="alert">{message}</p>}
    {preview && preview.pageId===id && <>
      <h3>{preview.title}</h3>
      <p>Internal revision {preview.versionNumber} · {live?'Live revision '+live.versionNumber:'Internal on this site'}</p>
      {preview.childCount>0&&<label className="inline">
        <input type="checkbox" checked={branch} disabled={disabled} onChange={e=>setBranch(e.target.checked)}/>Include subpages
      </label>}
      <p>{preview.count} {preview.count===1?'page':'pages'} selected. Eligible images and attachments are included automatically.</p>
      {preview.blockers.length>0&&<div role="alert" className="notice">
        <strong>{preview.blockers.length} of {preview.count} pages need attention</strong>
        {preview.blockers.map(b=><p key={b.pageId}>{b.title} · {b.warnings.join(' ')}{' '}
          <a href={'/workspaces/'+workspaceId+'/wiki/'+b.pageId} target="_blank" rel="noreferrer">Edit page</a></p>)}
        <ActionButton text="Validate again" onClick={()=>setRefresh(n=>n+1)}/>
      </div>}
      <details><summary>Release preview</summary><PublishedArticle body={preview.safeText}/>
        {preview.files.map(f=><p key={f.id}>{f.file.originalFileName}</p>)}</details>
      <label>Public slug<input value={selectedSlug} onChange={e=>setSlug(e.target.value)}/></label>
      <label className="inline"><input type="checkbox" checked={indexable} onChange={e=>setIndexable(e.target.checked)}/>Allow indexing when this portal is public</label>
      <div className="actions">
        <ActionButton color="black" text={branch?'Publish selected branch':'Publish page'} enabled={!disabled&&!preview.blockers.length&&!!selectedSlug}
          onClick={()=>void confirm('release')}/>
        {(live||branch)&&<ActionButton text={branch?'Withdraw branch':'Withdraw article'} color="danger" enabled={!disabled}
          onClick={()=>setWithdrawDigest(preview.digest)}/>}
        <ConfirmModal confirm={withdrawDigest===preview.digest?{
          title:branch?'Withdraw branch?':'Withdraw article?',variant:'warning',confirmLabel:'Withdraw',
          message:'Portal readers will lose access to the selected content. Your internal Wiki stays unchanged.'
        }:null} onResolve={ok=>{
          setWithdrawDigest(null);
          if(ok&&!disabled&&withdrawDigest===preview.digest)void confirm('withdraw');
        }}/>
      </div>
    </>}
    {!preview && branch && message&&<ActionButton text="Select this page only" onClick={()=>setBranch(false)}/>}
    {pub && pub.releases.filter(r=>r.generation!==pub.currentGeneration).map(r=><div key={r.generation}>
      <ActionButton text={'Restore release '+r.generation+' (revision '+r.versionNumber+')'} enabled={!disabled}
        onClick={()=>{void save({action:'rollback',pageId:id,generation:r.generation});}}/></div>)}
  </section>;
}
