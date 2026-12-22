import { FileText, Image, Paperclip, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { publicDownload, publicRequest } from './client';

type Attachment={id:string;fileName:string;mimeType:string;sizeBytes:number;createdAt:string;kind:'image'|'doc'|'other'};
const icons={image:Image,doc:FileText,other:Paperclip};

export default function RequestAttachments({base,refId,onError}:{base:string;refId:string;onError:(message:string)=>void}){
  const [items,setItems]=useState<Attachment[]>([]);
  const [busy,setBusy]=useState(false);
  const [over,setOver]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  const path=base+'/requests/'+encodeURIComponent(refId)+'/attachments';
  async function load(){
    const result=await publicRequest<{attachments:Attachment[]}>(path);
    setItems(result.attachments);
  }
  useEffect(()=>{
    const controller=new AbortController();
    void publicRequest<{attachments:Attachment[]}>(path,'GET',undefined,controller.signal)
      .then(result=>{if(!controller.signal.aborted)setItems(result.attachments)})
      .catch(e=>{if(!controller.signal.aborted)onError((e as Error).message)});
    return ()=>controller.abort();
  },[path]);
  async function upload(files:FileList|File[]){
    const chosen=[...files];
    if(!chosen.length||busy)return;
    setBusy(true);
    try{
      for(const file of chosen){
        const payload=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');
          reader.onerror=()=>reject(Error('Cannot read this file.'));
          reader.readAsDataURL(file);
        });
        const result=await publicRequest<{attachments:Attachment[]}>(path,'POST',{fileName:file.name,mimeType:file.type||'application/octet-stream',payload});
        setItems(result.attachments);
      }
    }catch(e){onError((e as Error).message);await load().catch(()=>undefined)}
    finally{setBusy(false)}
  }
  function drop(e:DragEvent){
    e.preventDefault();setOver(false);void upload(e.dataTransfer.files);
  }
  async function download(item:Attachment){
    try{
      const blob=await publicDownload(path+'/'+encodeURIComponent(item.id));
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=item.fileName;link.click();
      URL.revokeObjectURL(url);
    }catch(e){onError((e as Error).message)}
  }
  return <section className="request-attachments">
    <h2>Attachments</h2>
    {items.length?<ul>{items.map(item=>{
      const Icon=icons[item.kind]||Paperclip;
      return <li key={item.id}><button type="button" onClick={()=>void download(item)}><Icon size={16} aria-hidden="true"/><span>{item.fileName}</span></button></li>;
    })}</ul>:<p>No attachments yet.</p>}
    <div className={'drop-zone'+(over?' over':'')} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={drop}>
      <Upload size={16} aria-hidden="true"/>
      <span>{busy?'Uploading…':'Drop files here or choose files'}</span>
      <input ref={input} type="file" multiple hidden onChange={e=>{if(e.target.files)void upload(e.target.files);e.target.value=''}}/>
      <button type="button" disabled={busy} onClick={()=>input.current?.click()}>Add files</button>
    </div>
  </section>;
}
