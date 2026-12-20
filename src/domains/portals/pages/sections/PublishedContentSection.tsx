import { useEffect, useState, type ReactNode } from 'react';
import { errorMessage, portalRequest } from '../../api/management';
import PagePublicationDialog from '../../components/PagePublicationDialog';

type Article = { id:string; pageId:string; title:string; slug:string; parentId:string|null };
export default function PublishedContentSection({path,workspaceId,slug,canEdit}:{
  path:string;workspaceId:string;slug:string;canEdit:boolean;
}) {
  const [items,setItems]=useState<Article[]>();
  const [error,setError]=useState('');
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError('');
    portalRequest<{articles:Article[]}>(path+'/documentation/tree','GET',undefined,undefined,controller.signal)
      .then(data=>{if(!controller.signal.aborted)setItems(data.articles)})
      .catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e))});
    return ()=>controller.abort();
  },[path,refresh]);
  function branch(parentId:string|null):ReactNode {
    const rows=items?.filter(item=>item.parentId===parentId);
    if(!rows?.length)return null;
    return <ul style={{listStyle:'none',paddingLeft:parentId?20:0}}>{rows.map(row=>
      <li key={row.id}>
        <div style={{display:'flex',alignItems:'center',gap:8,paddingBlock:6}}>
          <a href={'/help/docs/'+slug+'/articles/'+row.slug}>{row.title}</a>
          {canEdit&&<PagePublicationDialog workspaceId={workspaceId} pageId={row.pageId} onChange={()=>setRefresh(v=>v+1)}/>}
        </div>
        {branch(row.id)}
      </li>)}</ul>;
  }
  return error?<p role="alert">{error}</p>:!items?<p>Loading articles…</p>:items.length?branch(null):<p>No published articles yet. Publish a page from the Wiki.</p>;
}
